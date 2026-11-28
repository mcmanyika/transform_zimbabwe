'use client'

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import {
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendEmailVerification,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth'
import { auth, db } from '@/lib/firebase/config'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { createNotification, getUserByReferralCode, createReferral, generateReferralCode } from '@/lib/firebase/firestore'
import type { UserProfile } from '@/types'

interface AuthContextType {
  user: User | null
  userProfile: UserProfile | null
  loading: boolean
  signUp: (email: string, password: string, name: string, referralCode?: string) => Promise<void>
  signIn: (email: string, password: string) => Promise<User>
  signInWithGoogle: (referralCode?: string) => Promise<User>
  logout: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  updateProfile: (data: Partial<UserProfile>) => Promise<void>
  refreshUserProfile: () => Promise<void>
  resendVerificationEmail: () => Promise<void>
  reloadUser: () => Promise<boolean>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function sendOnboarding(params: { email: string; name: string; userId: string; referredBy?: string }) {
  try {
    void createNotification({
      type: 'new_user',
      title: 'New User Registration',
      message: `${params.name} (${params.email}) just signed up.${params.referredBy ? ` Referred by ${params.referredBy}.` : ''}`,
      link: '/dashboard/admin/users',
    })
  } catch {
    /* non-critical */
  }

  try {
    fetch('/api/email/welcome', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: params.email, name: params.name, userId: params.userId }),
    }).catch(() => {})
  } catch {
    /* non-critical */
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!auth) {
      setLoading(false)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user)
      if (user) {
        // Fetch user profile from Firestore
        if (!db) {
          setLoading(false)
          return
        }
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid))
          if (userDoc.exists()) {
            const data = userDoc.data()
            const profile = {
              ...data,
              createdAt: data.createdAt?.toDate() || new Date(),
            } as UserProfile

            // Auto-generate referral code for existing users who don't have one
            if (!profile.referralCode) {
              try {
                const fallback = `TZ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
                const newCode = await Promise.race([
                  generateReferralCode(),
                  new Promise<string>((resolve) => setTimeout(() => resolve(fallback), 2500)),
                ])
                await setDoc(doc(db, 'users', user.uid), { referralCode: newCode }, { merge: true })
                profile.referralCode = newCode
              } catch (e) {
                console.warn('Could not auto-generate referral code:', e)
              }
            }

            setUserProfile(profile)

            if (user.emailVerified && (profile.onboardingSent === false || !profile.emailVerified)) {
              const updates: Partial<UserProfile> = { emailVerified: true }
              if (profile.onboardingSent === false) {
                sendOnboarding({
                  email: profile.email,
                  name: profile.name || user.displayName || profile.email,
                  userId: user.uid,
                })
                updates.onboardingSent = true
              }
              try {
                await setDoc(doc(db, 'users', user.uid), updates, { merge: true })
                setUserProfile({ ...profile, ...updates })
              } catch (e) {
                console.warn('Could not sync verification state:', e)
              }
            }
          } else {
            // Create profile if it doesn't exist
            const newProfile: UserProfile = {
              uid: user.uid,
              email: user.email!,
              name: user.displayName || undefined,
              membershipTier: 'free',
              role: 'supporter',
              createdAt: new Date(),
              emailVerified: user.emailVerified,
              photoURL: user.photoURL || undefined,
            }
            try {
              await setDoc(doc(db, 'users', user.uid), {
                ...newProfile,
                createdAt: new Date(),
              })
              setUserProfile(newProfile)
            } catch (createError) {
              console.error('Error creating user profile:', createError)
              // Still set the profile in state even if Firestore write fails
              setUserProfile(newProfile)
            }
          }
        } catch (error) {
          console.error('Error fetching user profile:', error)
          // Set a minimal profile if fetch fails
          setUserProfile({
            uid: user.uid,
            email: user.email!,
            name: user.displayName || undefined,
            membershipTier: 'free',
            role: 'supporter',
            createdAt: new Date(),
            emailVerified: user.emailVerified,
            photoURL: user.photoURL || undefined,
          })
        }
      } else {
        setUserProfile(null)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const signUp = async (email: string, password: string, name: string, referralCode?: string) => {
    if (!auth || !db) {
      throw new Error('Firebase is not initialized. Please configure your environment variables.')
    }
    const userCredential = await createUserWithEmailAndPassword(auth, email, password)
    const user = userCredential.user

    // Non-blocking: verification email should never freeze signup.
    void sendEmailVerification(user).catch((err) => {
      console.warn('Could not send verification email:', err)
    })

    // Look up referrer if a referral code was provided (non-critical)
    let referrerUser: UserProfile | null = null
    if (referralCode) {
      try {
        referrerUser = await Promise.race([
          getUserByReferralCode(referralCode),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
        ])
      } catch { /* non-critical */ }
    }

    // Prefer a generated code, but don't hang signup if Firestore is slow.
    let newReferralCode = `TZ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
    try {
      newReferralCode = await Promise.race([
        generateReferralCode(),
        new Promise<string>((resolve) => setTimeout(() => resolve(newReferralCode), 2500)),
      ])
    } catch {
      /* keep fallback code */
    }

    const userProfile: UserProfile = {
      uid: user.uid,
      email: user.email!,
      name,
      membershipTier: 'free',
      role: 'supporter',
      createdAt: new Date(),
      emailVerified: false,
      onboardingSent: false,
      referralCode: newReferralCode,
      ...(referrerUser ? { referredBy: referralCode } : {}),
    }

    try {
      await setDoc(doc(db, 'users', user.uid), {
        ...userProfile,
        createdAt: new Date(),
      }, { merge: true })
    } catch (err) {
      console.error('Could not write user profile during signup:', err)
      // Still continue — auth account already exists
    }
    setUserProfile(userProfile)

    // Create referral record if referred by someone
    if (referrerUser) {
      try {
        await createReferral({
          referrerUserId: referrerUser.uid,
          referredUserId: user.uid,
          referredEmail: email,
          referredName: name,
          status: 'signed_up',
        })
      } catch (e) { /* non-critical */ }
    }
  }

  const signIn = async (email: string, password: string) => {
    if (!auth) {
      throw new Error('Firebase is not initialized. Please configure your environment variables.')
    }
    const userCredential = await signInWithEmailAndPassword(auth, email, password)
    return userCredential.user
  }

  const signInWithGoogle = async (referralCode?: string) => {
    if (!auth || !db) {
      throw new Error('Firebase is not initialized. Please configure your environment variables.')
    }
    const provider = new GoogleAuthProvider()
    const userCredential = await signInWithPopup(auth, provider)
    const user = userCredential.user

    // Check if user profile exists
    const userDoc = await getDoc(doc(db, 'users', user.uid))
    if (!userDoc.exists()) {
      // Look up referrer if a referral code was provided
      let referrerUser: UserProfile | null = null
      if (referralCode) {
        try {
          referrerUser = await getUserByReferralCode(referralCode)
        } catch { /* non-critical */ }
      }

      // Create new user profile with referral code (don't hang on uniqueness check)
      let newReferralCode = `TZ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
      try {
        newReferralCode = await Promise.race([
          generateReferralCode(),
          new Promise<string>((resolve) => setTimeout(() => resolve(newReferralCode), 2500)),
        ])
      } catch { /* keep fallback */ }
      const userProfile: UserProfile = {
        uid: user.uid,
        email: user.email!,
        name: user.displayName || undefined,
        membershipTier: 'free',
        role: 'supporter',
        createdAt: new Date(),
        emailVerified: user.emailVerified,
        onboardingSent: true,
        photoURL: user.photoURL || undefined,
        referralCode: newReferralCode,
        ...(referrerUser ? { referredBy: referralCode } : {}),
      }
      try {
        await setDoc(doc(db, 'users', user.uid), {
          ...userProfile,
          createdAt: new Date(),
        })
      } catch (err) {
        console.error('Could not write Google user profile:', err)
      }

      // Create referral record if referred by someone
      if (referrerUser) {
        try {
          await createReferral({
            referrerUserId: referrerUser.uid,
            referredUserId: user.uid,
            referredEmail: user.email!,
            referredName: user.displayName || user.email!,
            status: 'signed_up',
          })
        } catch (e) { /* non-critical */ }
      }

      sendOnboarding({
        email: user.email!,
        name: user.displayName || user.email!,
        userId: user.uid,
        referredBy: referrerUser?.name || referrerUser?.email,
      })
    }
    return user
  }

  const logout = async () => {
    if (!auth) {
      throw new Error('Firebase is not initialized. Please configure your environment variables.')
    }
    await signOut(auth)
    setUserProfile(null)
  }

  const resetPassword = async (email: string) => {
    if (!auth) {
      throw new Error('Firebase is not initialized. Please configure your environment variables.')
    }
    await sendPasswordResetEmail(auth, email)
  }

  const updateProfile = async (data: Partial<UserProfile>) => {
    if (!user) throw new Error('No user logged in')
    if (!db) {
      throw new Error('Firebase is not initialized. Please configure your environment variables.')
    }
    await setDoc(doc(db, 'users', user.uid), data, { merge: true })
    setUserProfile((prev) => (prev ? { ...prev, ...data } : null))
  }

  const refreshUserProfile = async () => {
    if (!user || !db) return
    
    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid))
      if (userDoc.exists()) {
        const data = userDoc.data()
        setUserProfile({
          ...data,
          createdAt: data.createdAt?.toDate() || new Date(),
        } as UserProfile)
      }
    } catch (error) {
      console.error('Error refreshing user profile:', error)
    }
  }

  const resendVerificationEmail = useCallback(async () => {
    if (!auth?.currentUser) {
      throw new Error('No user logged in')
    }
    await sendEmailVerification(auth.currentUser)
  }, [])

  const reloadUser = useCallback(async () => {
    if (!auth?.currentUser) return false
    await auth.currentUser.reload()
    const current = auth.currentUser
    const verified = current.emailVerified
    setUser(current)

    if (!verified) {
      setUserProfile((prev) => (prev ? { ...prev, emailVerified: false } : prev))
      return false
    }

    if (db) {
      try {
        const userDoc = await getDoc(doc(db, 'users', current.uid))
        const data = userDoc.exists() ? userDoc.data() : {}
        const shouldOnboard = data.onboardingSent === false
        const updates: Partial<UserProfile> = { emailVerified: true }
        if (shouldOnboard) {
          sendOnboarding({
            email: data.email || current.email!,
            name: data.name || current.displayName || current.email!,
            userId: current.uid,
          })
          updates.onboardingSent = true
        }
        await setDoc(doc(db, 'users', current.uid), updates, { merge: true })
        setUserProfile((prev) => (prev ? { ...prev, ...updates } : prev))
      } catch (e) {
        console.warn('Could not sync verification state:', e)
        setUserProfile((prev) => (prev ? { ...prev, emailVerified: true } : prev))
      }
    }

    return true
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        signUp,
        signIn,
        signInWithGoogle,
        logout,
        resetPassword,
        updateProfile,
        refreshUserProfile,
        resendVerificationEmail,
        reloadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

