import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Network } from 'lucide-react';
import { appName } from '../../constants/branding';
import { useAuthStore } from '../../app/authStore';
import { authApi } from '../../api/authApi';
import { ApiError } from '../../api/client';
import '../../assets/css/LoginPage.css';

type GraphNode = { x: number; y: number; vx: number; vy: number; radius: number; color: string; label: string | null };

function GraphBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    let nodes: GraphNode[] = [];
    const mouse: { x: number | null; y: number | null; radius: number } = { x: null, y: null, radius: 170 };
    const labels = ['Entity', 'Ontology', 'Vector', 'Embedding', 'Relation', 'Schema', 'SPARQL', 'Cypher', 'Inference', 'Context', 'RAG', 'Node', 'Triple', 'GraphQL', 'Semantic'];
    const colors = ['#38BDF8', '#818CF8', '#2DD4BF', '#A78BFA'];
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.min(55, Math.max(15, Math.floor(canvas.width * canvas.height / 22000)));
      nodes = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * canvas.width, y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.55, vy: (Math.random() - 0.5) * 0.55,
        radius: i % 5 === 0 ? 5.5 : 3, color: colors[i % colors.length],
        label: i % 4 === 0 ? labels[i % labels.length] : null,
      }));
    };
    const move = (e: MouseEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const leave = () => { mouse.x = null; mouse.y = null; };
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      nodes.forEach((n, i) => {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
        for (let j = i + 1; j < nodes.length; j++) {
          const other = nodes[j];
          const distance = Math.hypot(n.x - other.x, n.y - other.y);
          if (distance < 155) {
            ctx.beginPath(); ctx.strokeStyle = `rgba(99,179,237,${(1 - distance / 155) * 0.28})`;
            ctx.lineWidth = 1; ctx.moveTo(n.x, n.y); ctx.lineTo(other.x, other.y); ctx.stroke();
          }
        }
        if (mouse.x !== null && mouse.y !== null) {
          const distance = Math.hypot(n.x - mouse.x, n.y - mouse.y);
          if (distance < mouse.radius) {
            ctx.beginPath(); ctx.strokeStyle = `rgba(45,212,191,${(1 - distance / mouse.radius) * 0.65})`;
            ctx.lineWidth = 1.3; ctx.moveTo(n.x, n.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
          }
        }
        ctx.beginPath(); ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = n.color; ctx.shadowBlur = 12; ctx.shadowColor = n.color; ctx.fill(); ctx.shadowBlur = 0;
        if (n.label) { ctx.font = '500 11px Inter,system-ui,sans-serif'; ctx.fillStyle = 'rgba(203,213,225,.55)'; ctx.fillText(n.label, n.x + 9, n.y + 4); }
      });
      frame = requestAnimationFrame(draw);
    };
    resize(); draw();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseleave', leave);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('mousemove', move); window.removeEventListener('mouseleave', leave); };
  }, []);
  return <canvas ref={canvasRef} className="kg-canvas" aria-hidden="true" />;
}

export function LoginPage() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!username.trim() || !password) { setError('Enter your username and password.'); return; }
    setPending(true); setError(null);
    try {
      // Preserve the existing application's authentication flow.
      const result = await authApi.login(username.trim(), password);
      setAuth(result.access_token, result.user);
      navigate('/', { replace: true });
    } catch (e) {
      setPassword('');
      setError(e instanceof ApiError ? (e.status === 401 ? 'Invalid username or password.' : e.message) : 'Sign in failed. Please try again.');
    } finally { setPending(false); }
  }
  return (
    <main className="kg-page">
      <GraphBackground />
      <div className="kg-glow kg-glow-1" aria-hidden="true" />
      <div className="kg-glow kg-glow-2" aria-hidden="true" />
      <div className="kg-shell">
        <section className="kg-info-panel" aria-label="About Knowledge Graph Studio">
          {/* <div className="kg-badge"><span className="kg-pulse-dot" /> Nitor Infotech &bull; LIVE</div> */}
          <div className="kg-brand">
            <div className="kg-logo-box"><Network size={28} strokeWidth={1.8} /></div>
            <div><h2>{appName || 'Knowledge Graph Studio'}</h2><p>Semantic Intelligence &amp; Ontology Workspace</p></div>
          </div>
          <h1 className="kg-headline">Connect entities.<br /><span>Reason across context.</span></h1>
          <p className="kg-description">Build, query, and visualize multi-dimensional knowledge graphs powering enterprise RAG pipelines and semantic discovery.</p>
        </section>
        <section className="kg-auth-card" aria-label="Sign in">
          <div className="kg-card-header"><h2>Sign in to Studio</h2><p>Enter your credentials to access your graph clusters</p></div>
          <form onSubmit={submit} className="kg-form" noValidate>
            {error && <div className="kg-error" role="alert">{error}</div>}
            <div className="kg-field"><label htmlFor="kg-username">Username</label><input id="kg-username" type="text" autoComplete="username" placeholder="Enter your username" value={username} onChange={(e) => { setUsername(e.target.value); setError(null); }} required autoFocus /></div>
            <div className="kg-field"><label htmlFor="kg-password">Password</label><div className="kg-password-wrap"><input id="kg-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} required /><button className="kg-eye-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
            <label className="kg-checkbox"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /><span>Remember me</span></label>
            <button type="submit" className="kg-submit-btn" disabled={pending}><span>{pending ? 'Signing in...' : 'Login'}</span><ArrowRight size={18} /></button>
          </form>
        </section>
      </div>
    </main>
  );
}
export default LoginPage;
