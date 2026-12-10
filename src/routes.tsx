import type { RouteObject } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import { AppLayout } from './layout/AppLayout'
import { About } from './pages/About'
import { Account } from './pages/Account'
import { CheckEmail } from './pages/auth/CheckEmail'
import { ForgotPassword } from './pages/auth/ForgotPassword'
import { ResetPassword } from './pages/auth/ResetPassword'
import { SignIn } from './pages/auth/SignIn'
import { SignUp } from './pages/auth/SignUp'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'about', element: <About /> },
      { path: 'sign-in', element: <SignIn /> },
      { path: 'sign-up', element: <SignUp /> },
      { path: 'check-email', element: <CheckEmail /> },
      { path: 'forgot-password', element: <ForgotPassword /> },
      { path: 'reset-password', element: <ResetPassword /> },
      {
        // Pages below need a signed-in user (specs/user-auth › Protected routes).
        element: <RequireAuth />,
        children: [{ path: 'account', element: <Account /> }],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]
