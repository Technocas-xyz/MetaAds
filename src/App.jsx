import AppRoutes from './routes/AppRoutes'
import { useApplyTheme } from './hooks/useTheme'

export default function App() {
  useApplyTheme()
  return <AppRoutes />
}
