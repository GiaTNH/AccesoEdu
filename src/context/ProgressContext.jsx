import { createContext, useContext, useState, useEffect } from 'react';
import { isSupabaseEnabled } from '../lib/backendMode';
import { useAuth } from './AuthContext';
import { progressService } from '../features/contenidos/services/progressService';

const ProgressContext = createContext(null);

/* oxlint-disable react(only-export-components) */

export function ProgressProvider({ children }) {
  const { user } = useAuth();
  // data: { [cursoId]: { progreso, completadas: [leccionIdx] } }
  const [data, setData] = useState({});
  // leccionIdMap: { [cursoId_leccionIdx]: uuid } — mapeo para Supabase
  const [leccionIdMap, setLeccionIdMap] = useState({});

  useEffect(() => {
    if (!user || !isSupabaseEnabled()) return;

    const load = async () => {
      const result = await progressService.listForStudent(user.id);
      if (!result.ok) return;
      const { inscriptions: inscripciones, completed: progreso } = result.data;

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
    const current = data[cursoId] || { progreso: 0, completadas: [] };
    const completadas = current.completadas.includes(leccionIdx)
      ? current.completadas
      : [...current.completadas, leccionIdx];
    const progreso = Math.round((completadas.length / total) * 100);

    setData(prev => {
      const cur = prev[cursoId] || { progreso: 0, completadas: [] };
      const nextCompleted = cur.completadas.includes(leccionIdx)
        ? cur.completadas
        : [...cur.completadas, leccionIdx];
      return {
        ...prev,
        [cursoId]: {
          progreso: Math.round((nextCompleted.length / total) * 100),
          completadas: nextCompleted,
        },
      };
    });

    if (!isSupabaseEnabled() || !user) return;

    // Persistir en Supabase
    const leccionUuid = leccionIdMap[`${cursoId}_${leccionIdx}`];
    if (leccionUuid) {
      await progressService.markLesson(user.id, leccionUuid, cursoId, progreso);
    }
  };

  const getProgress = (cursoId) => data[cursoId] || { progreso: 0, completadas: [] };

  return (
    <ProgressContext.Provider value={{ markLesson, getProgress }}>
      {children}
    </ProgressContext.Provider>
  );
}

export const useProgress = () => useContext(ProgressContext);
