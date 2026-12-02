import { useNavigate } from 'react-router-dom';

export function AccessibilityWelcome() {
  const navigate = useNavigate();

  return (
    <details className="card accessibility-welcome">
      <summary>Asistente de bienvenida: adapta tu experiencia</summary>
      <p>
        Configura AccesoEdu a tu manera. No necesitas indicar diagnósticos ni compartir información de salud.
      </p>
      <ol>
        <li>Prueba un ajuste rápido o personaliza texto, tipografía y contraste.</li>
        <li>Revisa la vista previa; los cambios se aplican de inmediato.</li>
        <li>Guarda tus preferencias para mantenerlas en tu cuenta o dispositivo.</li>
      </ol>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => navigate('/accesibilidad')}
      >
        Abrir perfil de accesibilidad
      </button>
    </details>
  );
}
