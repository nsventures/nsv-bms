import { slugify } from '../../lib/utils'
import { compressThumbnailFile } from '../lib/compressThumbnail'
import { thumbStoragePath } from '../lib/portfolioMedia'
import { getSupabase } from '../../lib/supabase'
import { canonicalCityName } from '../lib/cityNames'
import type {
  CityRow,
  CityWithCount,
  PortfolioItemRow,
  PortfolioStats,
} from '../types'

export async function fetchAdminCities(): Promise<CityRow[]> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('cities')
    .select('id, name, state, sort_order, is_active')
    .eq('is_active', true)
    .order('name')

  if (error) throw new Error(error.message)
  return (data ?? []) as CityRow[]
}

/** All cities for admin filters (includes hidden cities assigned to tours). */
export async function fetchAdminFilterCities(): Promise<CityWithCount[]> {
  return fetchAllAdminCities()
}

async function findCityByName(name: string): Promise<CityRow | null> {
  const supabase = getSupabase()
  const canonical = canonicalCityName(name)

  for (const candidate of [canonical, name.trim()]) {
    if (!candidate) continue
    const { data, error } = await supabase
      .from('cities')
      .select('id, name, state, sort_order, is_active')
      .ilike('name', candidate)
      .maybeSingle()

    if (error) throw new Error(error.message)
    if (data) return data as CityRow
  }

  return null
}

export async function createCity(name: string, state: string): Promise<CityRow> {
  const supabase = getSupabase()
  const trimmed = name.trim()
  const trimmedState = state.trim()
  if (!trimmed) throw new Error('City name is required')
  if (!trimmedState) throw new Error('State is required')

  const displayName = canonicalCityName(trimmed)
  const existing = await findCityByName(displayName)
  if (existing) return existing

  const { data: lastCity, error: sortError } = await supabase
    .from('cities')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (sortError) throw new Error(sortError.message)

  const { data, error } = await supabase
    .from('cities')
    .insert({
      name: displayName,
      state: trimmedState,
      sort_order: (lastCity?.sort_order ?? 0) + 1,
      is_active: true,
    })
    .select('id, name, state, sort_order, is_active')
    .single()

  if (error) throw new Error(error.message)
  return data as CityRow
}

export async function updateCityState(id: string, state: string): Promise<void> {
  const supabase = getSupabase()
  const trimmedState = state.trim()
  if (!trimmedState) throw new Error('State is required')

  const { error } = await supabase.from('cities').update({ state: trimmedState }).eq('id', id)
  if (error) throw new Error(error.message)
}

/** Supabase caps a single query at 1000 rows by default — page past that. */
const ADMIN_PAGE_SIZE = 1000

/**
 * Each admin tab is ordered by sort_order so drag-and-drop is the source of
 * truth. Public VR/Videos tabs use the same column once 028/029 are applied.
 */
function withAdminTabOrder(rows: PortfolioItemRow[]): PortfolioItemRow[] {
  const virtualTours = rows.filter((r) => r.media_type === 'virtual-tour')
  const videos = rows.filter((r) => r.media_type !== 'virtual-tour')

  virtualTours.sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id))
  videos.sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id))

  return [...virtualTours, ...videos]
}

export async function fetchAdminTours(): Promise<PortfolioItemRow[]> {
  const supabase = getSupabase()
  const all: PortfolioItemRow[] = []

  for (let from = 0; ; from += ADMIN_PAGE_SIZE) {
    const to = from + ADMIN_PAGE_SIZE - 1
    const { data, error } = await supabase
      .from('portfolio_items')
      .select('*, cities(name)')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)

    if (error) throw new Error(error.message)
    const batch = (data ?? []) as PortfolioItemRow[]
    all.push(...batch)
    if (batch.length < ADMIN_PAGE_SIZE) break
  }

  return withAdminTabOrder(all)
}

export async function fetchAdminTour(id: string): Promise<PortfolioItemRow | null> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('portfolio_items')
    .select('*, cities(name)')
    .eq('id', id)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data as PortfolioItemRow | null
}

export async function fetchPortfolioStats(): Promise<PortfolioStats> {
  const supabase = getSupabase()

  const [totalRes, videosRes, virtualToursRes, publishedRes] = await Promise.all([
    supabase.from('portfolio_items').select('id', { count: 'exact', head: true }),
    supabase
      .from('portfolio_items')
      .select('id', { count: 'exact', head: true })
      .eq('media_type', 'video'),
    supabase
      .from('portfolio_items')
      .select('id', { count: 'exact', head: true })
      .eq('media_type', 'virtual-tour'),
    supabase
      .from('portfolio_items')
      .select('id', { count: 'exact', head: true })
      .eq('is_published', true),
  ])

  for (const res of [totalRes, videosRes, virtualToursRes, publishedRes]) {
    if (res.error) throw new Error(res.error.message)
  }

  return {
    total: totalRes.count ?? 0,
    videos: videosRes.count ?? 0,
    virtualTours: virtualToursRes.count ?? 0,
    published: publishedRes.count ?? 0,
  }
}

export async function createTour(
  item: Omit<PortfolioItemRow, 'created_at' | 'updated_at' | 'cities'>,
): Promise<string> {
  const supabase = getSupabase()
  const baseId = slugify(item.id.trim()) || 'tour'
  const id = await uniqueTourId(baseId)

  let sortOrder = item.sort_order
  if (sortOrder == null || sortOrder === 0) {
    const { data: first } = await supabase
      .from('portfolio_items')
      .select('sort_order')
      .eq('media_type', item.media_type)
      .order('sort_order', { ascending: true })
      .limit(1)
      .maybeSingle()
    sortOrder = (first?.sort_order ?? 0) - 1
  }

  const { error } = await supabase
    .from('portfolio_items')
    .insert({ ...item, id, sort_order: sortOrder })
  if (error) {
    if (error.message.includes('portfolio_items_pkey') || error.code === '23505') {
      throw new Error(
        `A tour with ID "${id}" already exists. Change the URL slug or edit the existing item.`,
      )
    }
    throw new Error(error.message)
  }

  return id
}

export async function updateTour(
  id: string,
  item: Partial<Omit<PortfolioItemRow, 'id' | 'created_at' | 'updated_at' | 'cities'>>,
): Promise<void> {
  const supabase = getSupabase()
  // Never let form/draft overwrites change drag order
  const { sort_order: _ignored, ...safe } = item as Partial<PortfolioItemRow> & {
    sort_order?: number
  }

  const { error } = await supabase.from('portfolio_items').update(safe).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteTour(id: string): Promise<void> {
  const supabase = getSupabase()
  const { error } = await supabase.from('portfolio_items').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function uploadTourThumbnail(
  id: string,
  file: File,
  previousPath?: string | null,
): Promise<string> {
  const supabase = getSupabase()
  const compressed = await compressThumbnailFile(file, thumbStoragePath(id))
  const path = thumbStoragePath(id)

  const { error } = await supabase.storage.from('tour-thumbs').upload(path, compressed, {
    upsert: true,
    contentType: 'image/webp',
    cacheControl: '31536000',
  })

  if (error) throw new Error(error.message)

  if (previousPath && previousPath !== path) {
    try {
      await deleteTourThumbnail(previousPath)
    } catch {
      // ignore cleanup errors
    }
  }

  return path
}

export async function deleteTourThumbnail(path: string): Promise<void> {
  const supabase = getSupabase()
  const normalized = path.replace(/^\/+/, '').replace(/^tour-thumbs\//, '')
  if (!normalized) return
  await supabase.storage.from('tour-thumbs').remove([normalized])
}

export async function fetchAllAdminCities(): Promise<CityWithCount[]> {
  const supabase = getSupabase()
  const [{ data: cities, error: citiesError }, { data: tours, error: toursError }] =
    await Promise.all([
      supabase
        .from('cities')
        .select('id, name, state, sort_order, is_active')
        .order('sort_order')
        .order('name'),
      supabase.from('portfolio_items').select('city_id'),
    ])

  if (citiesError) throw new Error(citiesError.message)
  if (toursError) throw new Error(toursError.message)

  const counts: Record<string, number> = {}
  for (const row of tours ?? []) {
    if (row.city_id) counts[row.city_id] = (counts[row.city_id] ?? 0) + 1
  }

  return ((cities ?? []) as CityRow[]).map((city) => ({
    ...city,
    tour_count: counts[city.id] ?? 0,
  }))
}

export async function setCityActive(id: string, isActive: boolean): Promise<void> {
  const supabase = getSupabase()
  const { error } = await supabase.from('cities').update({ is_active: isActive }).eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteCity(id: string): Promise<void> {
  const supabase = getSupabase()
  const { error } = await supabase.from('cities').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** Move all tours from one city to another, then delete the source city. */
export async function mergeCities(sourceId: string, targetId: string): Promise<number> {
  if (sourceId === targetId) throw new Error('Choose a different city to merge into')

  const supabase = getSupabase()

  const { data: tours, error: fetchError } = await supabase
    .from('portfolio_items')
    .select('id')
    .eq('city_id', sourceId)

  if (fetchError) throw new Error(fetchError.message)

  if (tours?.length) {
    const { error: updateError } = await supabase
      .from('portfolio_items')
      .update({ city_id: targetId })
      .eq('city_id', sourceId)

    if (updateError) throw new Error(updateError.message)
  }

  await deleteCity(sourceId)
  return tours?.length ?? 0
}

export async function reorderTours(orderedIds: string[]): Promise<void> {
  const supabase = getSupabase()
  const updates = orderedIds.map((id, index) =>
    supabase.from('portfolio_items').update({ sort_order: index }).eq('id', id),
  )
  const results = await Promise.all(updates)
  const failed = results.find((r) => r.error)
  if (failed?.error) throw new Error(failed.error.message)
}

async function uniqueTourId(base: string): Promise<string> {
  let candidate = base
  let n = 2
  while (await fetchAdminTour(candidate)) {
    candidate = `${base}-${n}`
    n++
  }
  return candidate
}

export async function duplicateTour(id: string): Promise<string> {
  const tour = await fetchAdminTour(id)
  if (!tour) throw new Error('Tour not found')

  const baseId = slugify(`${tour.id}-copy`)
  const newId = await uniqueTourId(baseId)
  const supabase = getSupabase()

  let thumbnailPath: string | null = null
  if (tour.thumbnail_path) {
    const normalized = tour.thumbnail_path.replace(/^\/+/, '').replace(/^tour-thumbs\//, '')
    const newPath = thumbStoragePath(newId)
    const { data: blob, error: dlError } = await supabase.storage
      .from('tour-thumbs')
      .download(normalized)

    if (blob && !dlError) {
      const compressed = await compressThumbnailFile(blob, newPath)
      const { error: upError } = await supabase.storage
        .from('tour-thumbs')
        .upload(newPath, compressed, { upsert: true, contentType: 'image/webp', cacheControl: '31536000' })
      if (!upError) thumbnailPath = newPath
    }
  }

  await createTour({
    id: newId,
    name: `${tour.project_name?.trim() || tour.name} (Copy)`,
    link: tour.link,
    thumbnail_path: thumbnailPath,
    city_id: null,
    state: tour.state,
    builder_name: tour.builder_name,
    project_name: tour.project_name?.trim() || tour.name,
    city_label: tour.city_label,
    media_type: tour.media_type,
    category: tour.category,
    is_published: false,
    video_published_at: tour.video_published_at ?? null,
    // 0 lets createTour place the copy at #1 on its tab.
    sort_order: 0,
  })

  return newId
}
