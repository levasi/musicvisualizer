'use client'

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
  const { open, redirect, errorMessage, closeLogin } = useAuthUi()
  const { signInWithGoogle, pending, googleAuthConfigured } = useAuth()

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
          pending={pending}
          googleAuthConfigured={googleAuthConfigured}
          onSignIn={() => signInWithGoogle(redirect)}
        />
      </DialogContent>
    </Dialog>
  )
}
