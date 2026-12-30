'use client'
import { useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { Logo } from '@/components/bits.tsx'
import { signIn } from '@/lib/model.ts'
import { useNav, useProjects } from '@/lib/store.tsx'

/** Runs without a native submit, which sandboxed preview frames block before any handler sees it. */
const submits = (run: (form: HTMLFormElement) => void) => {
  const act = (form: HTMLFormElement | null) => { if (form?.reportValidity()) run(form) }
  return {
    form: {
      onSubmit: (e: FormEvent) => e.preventDefault(),
      onKeyDown: (e: KeyboardEvent<HTMLFormElement>) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); act(e.currentTarget) } },
    },
    button: { type: 'button' as const, className: 'main', onClick: (e: MouseEvent<HTMLButtonElement>) => act(e.currentTarget.form) },
  }
}

export function Login() {
  const { go, path } = useNav(), { be } = useProjects()
  const [wrong, setWrong] = useState(false)
  const [forgot, setForgot] = useState(false), [sent, setSent] = useState(false)
  const login = submits(form => {
    // Read from the fields, so a password manager's early fill counts too.
    const f = new FormData(form), user = signIn(String(f.get('email')), String(f.get('password')))
    setWrong(!user)
    // Someone who opened a screen's own address continues there after logging in.
    if (user) { be(user); if (path === '/') go('/projects') }
  }), recover = submits(() => setSent(true))
  return <div className="login">
    <section className="signin">
      <h1><Logo /></h1>
      {forgot ? <form {...recover.form}>
        <h2>Recover your password</h2>
        {sent ? <p role="status">If this were live, a recovery link would now be on its way. This design preview sends no email.</p> : <>
          <label htmlFor="r-user">User name</label><input id="r-user" required autoComplete="off" /><label htmlFor="r-mail">Email</label><input id="r-mail" type="email" required autoComplete="off" /><button {...recover.button}>Submit</button></>}
        <button type="button" className="link" onClick={() => { setForgot(false); setSent(false) }}>Back to log in</button>
      </form> : <form {...login.form}>
        <h2>EDMS log in</h2>
        <p>Welcome to EDMS. Please sign in with your registered account to access your project documents.</p>
        <label htmlFor="l-user">Username or email</label><input id="l-user" type="text" required autoComplete="off" name="email" onChange={() => setWrong(false)} /><label htmlFor="l-pass">Password</label><input id="l-pass" type="password" required autoComplete="off" name="password" onChange={() => setWrong(false)} />
        {wrong && <p className="err" role="alert">The email or password is not correct.</p>}
        <button {...login.button}>Log in</button><button type="button" className="link" onClick={() => setForgot(true)}>Forgot password</button>
      </form>}
    </section>
  </div>
}
