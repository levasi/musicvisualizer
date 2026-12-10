'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { LoginForm } from '@/components/auth/LoginForm'
import { useAuth } from '@/lib/providers/auth-provider'
import { useAuthUi } from '@/lib/providers/auth-ui-provider'

export function LoginDialog() {
  const { open, redirect, errorMessage, closeLogin, runBeforeSignIn } = useAuthUi()
  const { signInWithGoogle, pending, googleAuthConfigured } = useAuth()
  const [preparing, setPreparing] = useState(false)

  const onSignIn = async () => {
    if (preparing) return
    setPreparing(true)
    try {
      // Keep the current editor project across the OAuth page redirect.
      await runBeforeSignIn()
    } finally {
      setPreparing(false)
    }
    signInWithGoogle(redirect)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeLogin()
      }}
    >
      <DialogContent className="auth-login-dialog" showCloseButton>
        <DialogHeader>
          <DialogTitle>Sign in</DialogTitle>
          <DialogDescription>
            Use your Google account to access the studio and save projects.
          </DialogDescription>
        </DialogHeader>
        <LoginForm
          errorMessage={errorMessage}
          pending={pending || preparing}
          googleAuthConfigured={googleAuthConfigured}
          onSignIn={() => void onSignIn()}
        />
      </DialogContent>
    </Dialog>
  )
}
