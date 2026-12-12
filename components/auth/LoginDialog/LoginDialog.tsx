'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { LoginForm } from '@/components/auth/LoginForm/LoginForm'
import { useAuth } from '@/lib/providers/auth-provider'
import { useAuthUi } from '@/lib/providers/auth-ui-provider'
import styles from './LoginDialog.module.scss'

export function LoginDialog() {
  const { open, redirect, errorMessage, closeLogin, runBeforeSignIn } = useAuthUi()
  const { signInWithGoogle, pending, googleAuthConfigured, signInError } = useAuth()
  const [preparing, setPreparing] = useState(false)

  const onSignIn = async () => {
    if (preparing) return
    setPreparing(true)
    try {
      // Opens a popup, so the page (and the editor project) stays put. Only if the popup
      // is blocked does the page leave for Google; then the project is stashed first.
      await signInWithGoogle(redirect, { beforeRedirect: runBeforeSignIn })
    } finally {
      setPreparing(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeLogin()
      }}
    >
      <DialogContent className={styles.dialog} showCloseButton>
        <DialogHeader>
          <DialogTitle>Sign in</DialogTitle>
          <DialogDescription>
            Use your Google account to access the studio and save projects.
          </DialogDescription>
        </DialogHeader>
        <LoginForm
          errorMessage={signInError ?? errorMessage}
          pending={pending || preparing}
          googleAuthConfigured={googleAuthConfigured}
          onSignIn={() => void onSignIn()}
        />
      </DialogContent>
    </Dialog>
  )
}
