import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const ProgressContext = createContext(null);

// Datos iniciales mock para desarrollo
const MOCK_INITIAL = {
  1: { progreso: 68, completadas: [0] },
  2: { progreso: 35, completadas: [0, 1] },
  3: { progreso: 90, completadas: [0, 1] },
};

const isConfigured = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  return url && url !== 'https://TU_PROYECTO.supabase.co' && !url.includes('placeholder');
};

export function ProgressProvider({ children }) {
  const { user } = useAuth();
  // data: { [cursoId]: { progreso, completadas: [leccionIdx] } }
  const [data, setData] = useState(MOCK_INITIAL);
  // leccionIdMap: { [cursoId_leccionIdx]: uuid } — mapeo para Supabase
  const [leccionIdMap, setLeccionIdMap] = useState({});

  useEffect(() => {
    if (!user || !isConfigured()) return;

    const load = async () => {
      // Cargar progreso de inscripciones
      const { data: inscripciones } = await supabase
        .from('inscripciones')
        .select('curso_id, progreso_pct')
        .eq('estudiante_id', user.id);

      // Cargar lecciones completadas
      const { data: progreso } = await supabase
        .from('progreso_lecciones')
        .select('leccion_id, completada, lecciones(curso_id, orden)')
        .eq('estudiante_id', user.id)
        .eq('completada', true);

      if (!inscripciones) return;

      const newData = {};
      const newMap  = {};

      inscripciones.forEach(ins => {
        newData[ins.curso_id] = { progreso: ins.progreso_pct, completadas: [] };
      });

      progreso?.forEach(p => {
        const cursoId = p.lecciones?.curso_id;
        const orden   = p.lecciones?.orden;
        if (cursoId && orden !== undefined) {
          if (!newData[cursoId]) newData[cursoId] = { progreso: 0, completadas: [] };
          newData[cursoId].completadas.push(orden);
          newMap[`${cursoId}_${orden}`] = p.leccion_id;
        }
      });

      setData(newData);
      setLeccionIdMap(newMap);
    };

    load();
  }, [user]);

  const markLesson = async (cursoId, leccionIdx, total) => {
    // Actualizar estado local inmediatamente
    setData(prev => {
      const cur = prev[cursoId] || { progreso: 0, completadas: [] };
      const completadas = cur.completadas.includes(leccionIdx)
        ? cur.completadas
        : [...cur.completadas, leccionIdx];
      const progreso = Math.round((completadas.length / total) * 100);
      return { ...prev, [cursoId]: { progreso, completadas } };
    });

    if (!isConfigured() || !user) return;

    // Persistir en Supabase
    const leccionUuid = leccionIdMap[`${cursoId}_${leccionIdx}`];
    if (leccionUuid) {
      await supabase.from('progreso_lecciones').upsert({
        estudiante_id: user.id,
        leccion_id:    leccionUuid,
        completada:    true,
        completada_en: new Date().toISOString(),
      }, { onConflict: 'estudiante_id,leccion_id' });
    }

    // Actualizar progreso en inscripción
    const cur = data[cursoId] || { progreso: 0, completadas: [] };
    const completadas = cur.completadas.includes(leccionIdx)
      ? cur.completadas
      : [...cur.completadas, leccionIdx];
    const progreso = Math.round((completadas.length / total) * 100);

    await supabase.from('inscripciones')
      .update({ progreso_pct: progreso })
      .eq('estudiante_id', user.id)
      .eq('curso_id', cursoId);
  };

  const getProgress = (cursoId) => data[cursoId] || { progreso: 0, completadas: [] };

  return (
    <ProgressContext.Provider value={{ markLesson, getProgress }}>
      {children}
    </ProgressContext.Provider>
  );
}

export const useProgress = () => useContext(ProgressContext);
