export function DashboardContent({ children }: { children: React.ReactNode }) {
  return <div className="flex-1 h-full flex flex-col gap-4 p-4 overflow-auto bg-gray-50">{children}</div>
}
