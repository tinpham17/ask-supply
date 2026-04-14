import { getProducts } from '@/lib/actions/get-products'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProductTable } from '@/components/dashboard/product-table'
import { DashboardContent } from '@/components/layout/dashboard-content'
import { AuthGuard } from '@/components/auth/auth-guard'
import { getCategories } from '@/lib/actions/get-categories'

export default async function DashboardPage() {
  const products = await getProducts()
  const categories = await getCategories()

  const totalProducts = products.length
  const totalCategories = categories.length
  const averagePrice = products.length > 0
    ? products.reduce((sum, p) => sum + p.unit_price, 0) / products.length
    : 0

  return (
    <AuthGuard>
      <DashboardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Total Products</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold">{totalProducts}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Total Categories</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold">{totalCategories}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Average Unit Price</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold">${averagePrice.toFixed(2)}</div>
            </CardContent>
          </Card>
        </div>

        <ProductTable initialProducts={products} initialCategories={categories} />
      </DashboardContent>
    </AuthGuard>
  )
}
