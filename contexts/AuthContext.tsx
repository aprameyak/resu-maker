'use client'

import { createContext, useContext, ReactNode } from 'react'
import { SessionProvider, signIn as nextAuthSignIn, signOut as nextAuthSignOut, useSession } from 'next-auth/react'
import { trackUserAction } from '../lib/userTracking'

interface User {
  id: string
  email: string
  name?: string | null
  createdAt: string
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, metadata?: Record<string, any>) => Promise<any>;
  signIn: (email: string, password: string) => Promise<any>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: ReactNode;
}

const AuthBridge = ({ children }: AuthProviderProps) => {
  const { data: session, status } = useSession()

  const user: User | null = session?.user
    ? {
        id: (session.user as { id?: string }).id || '',
        email: session.user.email || '',
        name: session.user.name,
        createdAt: '',
      }
    : null

  const signUp = async (email: string, password: string, metadata: Record<string, any> = {}) => {
    const response = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, name: metadata.name })
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Signup failed')
    }

    const signInResult = await nextAuthSignIn('credentials', { email, password, redirect: false })
    if (signInResult?.error) {
      throw new Error('Account created, but signin failed')
    }

    if (data.user?.id) {
      await trackUserAction(data.user.id, 'auth_signup')
    }

    return data
  }

  const signIn = async (email: string, password: string) => {
    const result = await nextAuthSignIn('credentials', { email, password, redirect: false })

    if (result?.error) {
      throw new Error('Invalid email or password')
    }

    return result
  }

  const signOut = async () => {
    await nextAuthSignOut({ redirect: false })
  }

  const resetPassword = async (email: string) => {
    throw new Error('Password reset not yet implemented')
  }

  const value: AuthContextType = {
    user,
    loading: status === 'loading',
    signUp,
    signIn,
    signOut,
    resetPassword
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  return (
    <SessionProvider>
      <AuthBridge>{children}</AuthBridge>
    </SessionProvider>
  )
}
