import { createClient } from '@supabase/supabase-js'
import { OpenAI } from 'openai'
import { NextRequest, NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
)

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
})

interface QueryRequest {
  question: string
}

interface QueryResponse {
  answer: string
  sourceData: Array<{
    type: 'product' | 'price_history'
    data: unknown
  }>
  confidence: 'high' | 'medium' | 'low'
}

export async function POST(request: NextRequest) {
  try {
    const { question }: QueryRequest = await request.json()

    if (!question || typeof question !== 'string') {
      return NextResponse.json(
        { error: 'Question is required and must be a string' },
        { status: 400 }
      )
    }

    // Rate limiting: 10 requests per minute per IP
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown'
    const rateLimitResult = rateLimit(ip, 10, 60000) // 10 requests per minute

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please try again later.' },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': new Date(rateLimitResult.resetTime).toISOString()
          }
        }
      )
    }

    // Analyze the question to determine what data is needed
    const dataQuery = await analyzeQuestion(question)

    // Fetch relevant data from Supabase
    const relevantData = await fetchRelevantData(dataQuery)

    // If no data found, return appropriate response
    if (relevantData.length === 0) {
      return NextResponse.json({
        answer: "I couldn't find any relevant data to answer your question. Please try asking about specific products, prices, or stock levels.",
        sourceData: [],
        confidence: 'low'
      } as QueryResponse)
    }

    // Generate AI response with streaming
    const stream = await generateAIResponseStream(question, relevantData)

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    })

  } catch (error) {
    console.error('AI Query Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

async function analyzeQuestion(question: string): Promise<Record<string, unknown>> {
  const analysisPrompt = `
    Analyze this user question about a supply chain database and determine what data is needed:
    
    Question: "${question}"
    
    Available tables:
    - products: id, name, sku, category, unit_of_measure, unit_price, stock_quantity, supplier_name, country_of_origin
    - price_history: id, product_id, price, currency, date_recorded
    
    Return a JSON object with:
    {
      "needsProducts": boolean,
      "needsPriceHistory": boolean,
      "productFilter": string | null,
      "categoryFilter": string | null,
      "supplierFilter": string | null,
      "stockFilter": "low" | "normal" | null,
      "timeRange": string | null
    }
    
    Examples:
    - "What is the current price of matcha powder?" -> {"needsProducts": true, "needsPriceHistory": false, "productFilter": "matcha powder", "categoryFilter": null, "supplierFilter": null, "stockFilter": null, "timeRange": null}
    - "Which ingredients are running low on stock?" -> {"needsProducts": true, "needsPriceHistory": false, "productFilter": null, "categoryFilter": null, "supplierFilter": null, "stockFilter": "low", "timeRange": null}
    - "Show me the price trend for spirulina over the last 3 months." -> {"needsProducts": true, "needsPriceHistory": true, "productFilter": "spirulina", "categoryFilter": null, "supplierFilter": null, "stockFilter": null, "timeRange": "3 months"}
    - "Which supplier has the most products?" -> {"needsProducts": true, "needsPriceHistory": false, "productFilter": null, "categoryFilter": null, "supplierFilter": null, "stockFilter": null, "timeRange": null}
  `

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: analysisPrompt }],
    temperature: 0.1,
    response_format: { type: "json_object" }
  })

  return JSON.parse(response.choices[0].message.content || '{}')
}

async function fetchRelevantData(dataQuery: Record<string, unknown>) {
  const result: Array<{ type: 'product' | 'price_history', data: unknown }> = []

  try {
    // Fetch products data
    if (dataQuery.needsProducts as boolean) {
      let productsQuery = supabase.from('products').select('*')

      // Apply filters
      if (dataQuery.productFilter as string) {
        productsQuery = productsQuery.ilike('name', `%${dataQuery.productFilter as string}%`)
      }
      if (dataQuery.categoryFilter as string) {
        productsQuery = productsQuery.eq('category', dataQuery.categoryFilter as string)
      }
      if (dataQuery.supplierFilter as string) {
        productsQuery = productsQuery.ilike('supplier_name', `%${dataQuery.supplierFilter as string}%`)
      }
      if ((dataQuery.stockFilter as string) === 'low') {
        productsQuery = productsQuery.lt('stock_quantity', 100)
      }

      const { data: products, error } = await productsQuery

      if (!error && products) {
        result.push({ type: 'product', data: products })
      }
    }

    // Fetch price history if needed
    if (dataQuery.needsPriceHistory && dataQuery.productFilter) {
      // First get the product ID
      const { data: products } = await supabase
        .from('products')
        .select('id')
        .ilike('name', `%${dataQuery.productFilter}%`)
        .limit(1)

      if (products && products.length > 0) {
        const productId = products[0].id
        
        let priceQuery = supabase
          .from('price_history')
          .select('*')
          .eq('product_id', productId)
          .order('date_recorded', { ascending: false })

        // Apply time range filter
        const timeRangeStr = dataQuery.timeRange as string
        if (timeRangeStr) {
          const daysAgo = timeRangeStr.includes('month') 
            ? parseInt(timeRangeStr) * 30 
            : parseInt(timeRangeStr) || 90
          const cutoffDate = new Date()
          cutoffDate.setDate(cutoffDate.getDate() - daysAgo)
          priceQuery = priceQuery.gte('date_recorded', cutoffDate.toISOString())
        }

        const { data: priceHistory, error } = await priceQuery.limit(100)

        if (!error && priceHistory) {
          result.push({ type: 'price_history', data: priceHistory })
        }
      }
    }

  } catch (error) {
    console.error('Error fetching relevant data:', error)
  }

  return result
}

async function generateAIResponseStream(question: string, relevantData: Array<{ type: 'product' | 'price_history', data: unknown }>) {
  const contextData = relevantData.map(item => ({
    type: item.type,
    data: item.data
  }))

  const prompt = `
    You are an AI assistant for a supply chain management system. Answer the user's question based ONLY on the provided database data.

    User Question: "${question}"

    Database Context:
    ${JSON.stringify(contextData, null, 2)}

    Instructions:
    1. Answer ONLY based on the provided data
    2. Include specific product names, SKUs, prices, and other details from the data
    3. If the data doesn't contain enough information to fully answer, acknowledge the limitations
    4. Be concise but thorough
    5. Format currency values properly (e.g., $45.99)
    6. For price trends, mention the price range and any patterns
    7. For stock questions, mention specific quantities

    Confidence guidelines:
    - High: Data directly answers the question completely
    - Medium: Data partially answers the question or requires some interpretation
    - Low: Data is insufficient or requires significant assumptions

    At the end, provide your confidence level in this format: [CONFIDENCE: high|medium|low]
  `

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const response = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
          stream: true,
        })

        let fullContent = ''

        for await (const chunk of response) {
          const content = chunk.choices[0]?.delta?.content || ''
          if (content) {
            fullContent += content
            // Send the content as SSE
            controller.enqueue(`data: ${JSON.stringify({ type: 'content', content })}\n\n`)
          }
        }

        // Extract confidence from the response
        const confidenceMatch = fullContent.match(/\[CONFIDENCE:\s*(high|medium|low)\]/i)
        const confidence = confidenceMatch ? confidenceMatch[1].toLowerCase() as 'high' | 'medium' | 'low' : 'medium'

        // Remove confidence marker from content for display
        const cleanContent = fullContent.replace(/\[CONFIDENCE:\s*(high|medium|low)\]/i, '').trim()

        // Send final metadata with cleaned content
        controller.enqueue(`data: ${JSON.stringify({
          type: 'done',
          content: cleanContent,
          sourceData: relevantData.map(item => ({
            type: item.type,
            data: item.type === 'product'
              ? (item.data as Array<{
                  id: string;
                  name: string;
                  sku: string;
                  unit_price: number;
                  stock_quantity: number;
                  supplier_name: string;
                }>).map((p) => ({
                  name: p.name,
                  sku: p.sku,
                  price: p.unit_price,
                  stock: p.stock_quantity,
                  supplier: p.supplier_name
                }))
              : (item.data as Array<{
                  date_recorded: string;
                  price: number;
                  currency: string;
                }>).map((ph) => ({
                  date: ph.date_recorded,
                  price: ph.price,
                  currency: ph.currency
                }))
          })),
          confidence
        })}\n\n`)

        controller.close()
      } catch (error) {
        console.error('Streaming error:', error)
        controller.enqueue(`data: ${JSON.stringify({ type: 'error', error: 'Failed to generate response' })}\n\n`)
        controller.close()
      }
    },
  })

  return stream
}
