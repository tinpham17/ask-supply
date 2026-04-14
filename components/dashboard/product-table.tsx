'use client'

import { useState, useMemo } from 'react'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { getProducts } from '@/lib/actions/get-products'
import { getPriceHistory } from '@/lib/actions/get-price-history'

interface ProductTableProps {
  initialProducts: Awaited<ReturnType<typeof getProducts>>
  initialCategories: string[]
}

export function ProductTable({ initialProducts, initialCategories }: ProductTableProps) {
  const [products] = useState<Awaited<ReturnType<typeof getProducts>>>(initialProducts)
  const [categories] = useState<string[]>(initialCategories)
  const [selectedProduct, setSelectedProduct] = useState<Awaited<ReturnType<typeof getProducts>>[number] | null>(null)
  const [priceHistory, setPriceHistory] = useState<Awaited<ReturnType<typeof getPriceHistory>>>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [sortBy, setSortBy] = useState<'name' | 'price' | 'stock'>('name')

  const fetchPriceHistory = async (productId: string): Promise<void> => {
    const data = await getPriceHistory(productId)
    setPriceHistory(data)
  }

  const handleProductClick = (product: Awaited<ReturnType<typeof getProducts>>[number]) => {
    setSelectedProduct(product)
    fetchPriceHistory(product.id)
  }

  const filteredProducts = useMemo(() => {
    let filtered = products

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(product => product.category === selectedCategory)
    }

    if (searchTerm) {
      filtered = filtered.filter(product =>
        product.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    switch (sortBy) {
      case 'name':
        return filtered.sort((a, b) => a.name.localeCompare(b.name))
      case 'price':
        return filtered.sort((a, b) => a.unit_price - b.unit_price)
      case 'stock':
        return filtered.sort((a, b) => b.stock_quantity - a.stock_quantity)
      default:
        return filtered
    }
  }, [products, searchTerm, selectedCategory, sortBy])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Products</CardTitle>
            <CardDescription>Click a product to view details</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <Field>
                <Input
                  placeholder="Search products..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </Field>
              <Field>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map(category => (
                      <SelectItem key={category} value={category}>{category}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <Select value={sortBy} onValueChange={(value) => setSortBy(value as 'name' | 'price' | 'stock')}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sort by Name" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Sort by Name</SelectItem>
                    <SelectItem value="price">Sort by Price</SelectItem>
                    <SelectItem value="stock">Sort by Stock</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Supplier</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow
                    key={product.id}
                    className="cursor-pointer"
                    onClick={() => handleProductClick(product)}
                  >
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell>{product.sku}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{product.category}</Badge>
                    </TableCell>
                    <TableCell>${product.unit_price}</TableCell>
                    <TableCell>{product.stock_quantity}</TableCell>
                    <TableCell>{product.supplier_name}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-1">
        {selectedProduct ? (
          <Card>
            <CardHeader>
              <CardTitle>{selectedProduct.name}</CardTitle>
              <CardDescription>{selectedProduct.sku}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium">Details</h4>
                  <div className="mt-2 space-y-1 text-sm">
                    <p><strong>Category:</strong> {selectedProduct.category}</p>
                    <p><strong>Unit:</strong> {selectedProduct.unit_of_measure}</p>
                    <p><strong>Price:</strong> ${selectedProduct.unit_price}</p>
                    <p><strong>Stock:</strong> {selectedProduct.stock_quantity}</p>
                    <p><strong>Supplier:</strong> {selectedProduct.supplier_name}</p>
                    <p><strong>Origin:</strong> {selectedProduct.country_of_origin}</p>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium">Price History (Last 30 days)</h4>
                  <div className="mt-2">
                    {priceHistory.length > 0 ? (
                      <ResponsiveContainer width="100%" height={200}>
                        <LineChart data={priceHistory.slice(0, 30).reverse()}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date_recorded" 
                            tickFormatter={(value) => new Date(value).toLocaleDateString()}
                          />
                          <YAxis />
                          <Tooltip 
                            labelFormatter={(value) => value ? new Date(value).toLocaleDateString() : ''}
                            formatter={(value) => value ? [`$${value}`, 'Price'] : ['', '']}
                          />
                          <Line 
                            type="monotone" 
                            dataKey="price" 
                            stroke="#2563eb" 
                            strokeWidth={2}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-gray-500">No price history available</p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Product Details</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-500">Select a product to view details</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
