import { Accessibility, ArrowRight, BookOpenCheck, Check, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

export function AccessibilityWelcome({ admin = false, reduceMotion = false }) {
  const navigate = useNavigate();

  return (
    <motion.section
      className={`accessibility-welcome${admin ? ' accessibility-welcome--admin' : ''}`}
      aria-labelledby="accessibility-welcome-title"
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.12, ease: 'easeOut' }}
    >
      <div className="accessibility-welcome-content">
        <span className="accessibility-welcome-icon" aria-hidden="true"><Sparkles size={20} /></span>
        <div>
          <p className="accessibility-welcome-kicker">Aprende a tu manera</p>
          <h2 id="accessibility-welcome-title">Personaliza tu experiencia</h2>
          <p className="accessibility-welcome-description">
            Ajusta AccesoEdu a tus preferencias. No necesitas compartir diagnósticos ni información de salud.
          </p>
          <ul>
            <li><Check size={16} aria-hidden="true" /> Ajusta texto, tipografía y contraste.</li>
            <li><Check size={16} aria-hidden="true" /> Prueba los cambios de inmediato.</li>
            <li><Check size={16} aria-hidden="true" /> Guarda tus preferencias en la cuenta o el dispositivo.</li>
          </ul>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/accesibilidad')}>
            <Accessibility size={16} aria-hidden="true" />
            Explorar accesibilidad
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <BookOpenCheck className="accessibility-welcome-art" size={104} strokeWidth={1.2} aria-hidden="true" />
      </div>
    </motion.section>
  );
}
