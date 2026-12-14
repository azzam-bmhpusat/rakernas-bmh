import { AdminRouteFade } from "@/components/motion/admin-motion";

export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <AdminRouteFade>{children}</AdminRouteFade>;
}
