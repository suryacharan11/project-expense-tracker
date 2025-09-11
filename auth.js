// Lightweight client-side auth using localStorage. For demo use only.
// Stores users under key 'et_users' and session under 'et_session'.

(function(global){
  const USERS_KEY = 'et_users';
  const SESSION_KEY = 'et_session';

  function loadUsers(){
    try{ return JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); }catch{ return [] }
  }
  function saveUsers(users){ localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
  function setSession(session){ localStorage.setItem(SESSION_KEY, JSON.stringify(session)); }
  function getSession(){ try{ return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }catch{ return null } }
  function clearSession(){ localStorage.removeItem(SESSION_KEY); }

  async function hashPassword(password){
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(digest));
    return bytes.map(b=>b.toString(16).padStart(2,'0')).join('');
  }

  const Auth = {
    isAuthenticated(){ return !!getSession(); },
    currentUser(){ return getSession(); },
    async signup({name, email, password}){
      const users = loadUsers();
      if(users.find(u=>u.email===email)) throw new Error('Email already registered');
      const passwordHash = await hashPassword(password);
      const user = { id: 'u_'+Date.now(), name, email, passwordHash, createdAt: Date.now() };
      users.push(user); saveUsers(users);
      setSession({ id: user.id, name: user.name, email: user.email });
    },
    async login(email, password){
      const users = loadUsers();
      const user = users.find(u=>u.email===email);
      if(!user) throw new Error('No account found for this email');
      const passwordHash = await hashPassword(password);
      if(user.passwordHash !== passwordHash) throw new Error('Incorrect password');
      setSession({ id: user.id, name: user.name, email: user.email });
    },
    logout(){ clearSession(); },
  };

  global.Auth = Auth;
})(window);


