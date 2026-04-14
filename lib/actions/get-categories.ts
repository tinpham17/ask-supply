import { createClient } from '@/lib/supabase/server'

export async function getCategories() {
  const supabase = await createClient()
  
  const { data, error } = await supabase
    .from('products')
    .select('category')

  if (error) {
    console.error('Error fetching categories:', error)
    return []
  }

  return Array.from(new Set(data?.map((product) => product.category)))
}
