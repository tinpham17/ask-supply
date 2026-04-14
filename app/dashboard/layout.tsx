"use client"

import { useState } from "react"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { DashboardSidebar } from "@/components/layout/dashboard-sidebar"
import { DashboardTopbar } from "@/components/layout/dashboard-topbar"
import { AiSidebar } from "@/components/layout/ai-sidebar"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [isAiOpen, setIsAiOpen] = useState(false)

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <DashboardSidebar />
      <SidebarInset>
        <DashboardTopbar onAiToggle={() => setIsAiOpen(!isAiOpen)} />
        {children}
      </SidebarInset>
      <AiSidebar isOpen={isAiOpen} onOpenChange={setIsAiOpen} />
    </SidebarProvider>
  )
}
