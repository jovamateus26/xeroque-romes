'use client';
import { useEffect, useState } from 'react';
import { api, fazer } from '../componentes/base';

export default function Entrar() {
  const [definida, setDefinida] = useState<boolean>();
  useEffect(() => { fazer(async () => {
    const s = await api('sessao');
    if (s.logado) location.assign('/'); else setDefinida(s.definida);
  }); }, []);
  if (definida === undefined) return <p className="vazio">Carregando…</p>;
  return (
    <form className="cartao" style={{ maxWidth: 380, margin: '40px auto' }} onSubmit={(e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.currentTarget));
      if (!definida && d.senha !== d.repetir) return alert('As duas senhas não são iguais.');
      fazer(() => api('sessao', 'POST', d), () => location.assign('/'));
    }}>
      <h2>{definida ? 'Entrar' : 'Crie a senha deste app'}</h2>
      {!definida && <p><small>Vale para este computador, com pelo menos 8 caracteres. Guarde-a: não há recuperação por e-mail.</small></p>}
      <label>Senha<input name="senha" type="password" required minLength={definida ? 1 : 8} autoFocus autoComplete={definida ? 'current-password' : 'new-password'} /></label>
      {!definida && <label>Repita a senha<input name="repetir" type="password" required minLength={8} autoComplete="new-password" /></label>}
      <button className="primario">{definida ? 'Entrar' : 'Criar e entrar'}</button>
    </form>
  );
}
