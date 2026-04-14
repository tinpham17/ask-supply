import { createClient } from '@/lib/supabase/client'

export async function getPriceHistory(productId: string) {
  const supabase = createClient()
  
  const { data, error } = await supabase
    .from('price_history')
    .select('*')
    .eq('product_id', productId)
    .order('date_recorded', { ascending: false })
    .limit(30)

  if (error) {
    console.error('Error fetching price history:', error)
    return []
  }

  return data || []
}
