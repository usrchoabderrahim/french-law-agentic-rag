import { useState } from 'react'
import type { FormEvent } from 'react'

import {
  Scale,
  LockKeyhole,
  ArrowLeft,
  LoaderCircle,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react'

import { login, USE_MOCK } from '../../lib/api'
import type { User } from '../../lib/api-types'

interface LoginPageProps {
  onLogin: (user: User) => void
  onBack: () => void
}

export default function LoginPage({
  onLogin,
  onBack,
}: LoginPageProps) {

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    if (!username.trim() || !password || isLoading) {
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const user = await login(
        username.trim(),
        password
      )

      setPassword('')
      onLogin(user)

    } catch {
      setError(
        'Connexion impossible. Vérifiez vos identifiants ou réessayez.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex h-dvh min-h-0 w-full flex-col overflow-y-auto overflow-x-hidden bg-workspace px-4 py-5 text-primary sm:py-6">

      <div className="mx-auto my-auto w-full max-w-sm shrink-0 md:max-w-md">
        {/* Back navigation */}
        <button
          type="button"
          onClick={onBack}
          disabled={isLoading}
          className="mb-4 flex cursor-pointer items-center gap-2 text-xs text-muted transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowLeft size={15} />

          Retour à l'assistant

        </button>

        {/* Login card */}
        <div className="rounded-2xl border border-line bg-sidebar p-5 shadow-sm sm:p-6">

          {/* Branding */}
          <div className="mb-5 flex flex-col items-center text-center">

            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">

              <Scale
                size={23}
                strokeWidth={1.7}
              />

            </div>

            <h1 className="text-xl font-semibold">

              Juris AI

            </h1>

            <p className="mt-1 text-xs text-muted">

              Connexion administrateur

            </p>

          </div>

          {/* Authentication form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >

            {/* Username */}
            <div>

              <label
                htmlFor="username"
                className="mb-1.5 block text-xs font-medium"
              >

                Identifiant

              </label>

              <input
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) =>
                  setUsername(event.target.value)
                }
                placeholder="Votre identifiant"
                required
                disabled={isLoading}
                className="w-full rounded-lg border border-line bg-workspace px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-muted focus:border-muted focus-visible:ring-1 focus-visible:ring-muted"
              />

            </div>

            {/* Password */}
            <div>

              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium"
              >

                Mot de passe

              </label>

              <div className="relative">

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Votre mot de passe"
                  required
                  disabled={isLoading}
                  className="w-full rounded-lg border border-line bg-workspace px-3 py-2.5 pr-11 text-sm outline-none transition-colors placeholder:text-muted focus:border-muted focus-visible:ring-1 focus-visible:ring-muted"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword((previous) => !previous)
                  }
                  aria-label={
                    showPassword
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                  disabled={isLoading}
                  className="absolute inset-y-0 right-3 flex cursor-pointer items-center text-muted transition-colors hover:text-primary"
                >

                  {showPassword
                    ? <EyeOff size={16} />
                    : <Eye size={16} />}

                </button>

              </div>

            </div>

            {/* Error message */}
            {error && (

              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700"
              >

                <AlertCircle
                  size={15}
                  className="mt-0.5 shrink-0"
                />

                <span>{error}</span>

              </div>

            )}

            {/* Login button */}
            <button
              type="submit"
              disabled={
                !username.trim() ||
                !password ||
                isLoading
              }
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
            >

              {isLoading ? (

                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />

              ) : (

                <LockKeyhole size={16} />

              )}

              {isLoading
                ? 'Connexion en cours...'
                : 'Se connecter'}

            </button>

          </form>

          {/* Development credentials */}
          {USE_MOCK && (

            <div className="mt-4 rounded-lg border border-line bg-workspace p-2.5 text-[11px] leading-relaxed text-muted">

              <p className="mb-1 font-medium text-primary">

                Mode démonstration

              </p>

              <p>Identifiant : admin</p>

              <p>Mot de passe : demo-admin</p>

            </div>

          )}

          {/* Security notice */}
          <p className="mt-4 text-center text-[10px] leading-relaxed text-muted">

            Accès réservé aux comptes autorisés.
            Les permissions sont déterminées par le serveur.

          </p>

        </div>

        {/* Footer */}
        <p className="mt-4 text-center text-[10px] text-muted">

          Juris AI — Assistant de recherche juridique

        </p>

      </div>

    </div>
  )
}