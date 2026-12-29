'use client'
import { useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { Logo, UserPick } from '@/components/bits.tsx'
import { useNav } from '@/lib/store.tsx'

/** Runs without a native submit, which sandboxed preview frames block before any handler sees it. */
const submits = (run: () => void) => {
  const act = (form: HTMLFormElement | null) => { if (form?.reportValidity()) run() }
  return {
    form: {
      onSubmit: (e: FormEvent) => e.preventDefault(),
      onKeyDown: (e: KeyboardEvent<HTMLFormElement>) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); act(e.currentTarget) } },
    },
    button: { type: 'button' as const, className: 'main', onClick: (e: MouseEvent<HTMLButtonElement>) => act(e.currentTarget.form) },
  }
}

export function Login() {
  const { go } = useNav()
  const [forgot, setForgot] = useState(false), [sent, setSent] = useState(false)
  const login = submits(() => go('/projects')), recover = submits(() => setSent(true))
  return <div className="login">
    <section className="signin">
      <h1><Logo /></h1>
      {forgot ? <form {...recover.form}>
        <h2>Recover your password</h2>
        {sent ? <p role="status">If this were live, a recovery link would now be on its way. This design preview sends no email.</p> : <>
          <label htmlFor="r-user">User name</label><input id="r-user" required autoComplete="off" /><label htmlFor="r-mail">Email</label><input id="r-mail" type="email" required autoComplete="off" /><button {...recover.button}>Submit</button></>}
        <button type="button" className="link" onClick={() => { setForgot(false); setSent(false) }}>Back to log in</button>
      </form> : <form {...login.form}>
        <h2>IDMS log in</h2>
        <p>Design preview. Do not enter a real password: nothing is checked, and Log in opens the sample projects.</p>
        <label htmlFor="l-user">User name</label><input id="l-user" autoComplete="off" /><label htmlFor="l-pass">Password</label><input id="l-pass" type="password" autoComplete="off" />
        <label htmlFor="l-as">User to try (demo only)</label><UserPick id="l-as" />
        <button {...login.button}>Log in</button><button type="button" className="link" onClick={() => setForgot(true)}>Forgot password</button>
      </form>}
    </section>
  </div>
}
