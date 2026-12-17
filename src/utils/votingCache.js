// src/utils/votingCache.js
import { supabase } from '../services/supabase.js';
import { getDeviceFingerprint, getPersistentVoterId } from './deviceFingerprint.js';

const VOTED_KEY = 'iec_voted1';

export const getUserId = getPersistentVoterId;

export const getVoterIdentity = async () => {
  const [userId, deviceFp] = await Promise.all([
    getPersistentVoterId(),
    getDeviceFingerprint(),
  ]);
  return { userId, deviceFp };
};

/**
 * Comprueba en Supabase si el dispositivo ya votó en esta categoría
 * comparando tanto el token persistente (user_id) como la huella (device_fp).
 */
export const getVotedNomineeId = async (categoryId) => {
  const { userId, deviceFp } = await getVoterIdentity();

  const { data, error } = await supabase
    .from('votes')
    .select('nominee_id')
    .eq('category_id', categoryId)
    .or(`user_id.eq.${userId},device_fp.eq.${deviceFp}`)
    .limit(1);

  if (error) {
    console.error('Error comprobando voto:', error);
    return null;
  }

  return data && data.length > 0 ? data[0].nominee_id : null;
};

export const hasVotedCategory = async (categoryId) => {
  const nomineeId = await getVotedNomineeId(categoryId);
  return nomineeId !== null;
};

/**
 * Registra el voto enviando user_id + device_fp y maneja violaciones UNIQUE (23505).
 */
export const markCategoryVoted = async (categoryId, nomineeId) => {
  const { userId, deviceFp } = await getVoterIdentity();

  const { error } = await supabase.from('votes').insert({
    category_id: categoryId,
    nominee_id: nomineeId,
    user_id: userId,
    device_fp: deviceFp,
  });

  if (error) {
    if (error.code === '23505') {
      const existingNomineeId = await getVotedNomineeId(categoryId);
      return { ok: false, duplicate: true, existingNomineeId };
    }
    console.error('Error insertando voto:', error);
    return { ok: false, duplicate: false, existingNomineeId: null };
  }

  try {
    const raw = localStorage.getItem(VOTED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.includes(categoryId)) {
      list.push(categoryId);
      localStorage.setItem(VOTED_KEY, JSON.stringify(list));
    }
  } catch {
    // Cache local opcional
  }

  return { ok: true, duplicate: false, existingNomineeId: nomineeId };
};

export const resetCategoryVoted = (categoryId) => {
  const raw = localStorage.getItem(VOTED_KEY);
  if (!raw) return;
  const list = JSON.parse(raw);
  const filtered = list.filter((id) => String(id) !== String(categoryId));
  localStorage.setItem(VOTED_KEY, JSON.stringify(filtered));
};

export const resetAllVoted = () => {
  localStorage.removeItem(VOTED_KEY);
};
