import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FolderKanban,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../services/supabase.js';
import { AVAILABLE_CUTOUTS, mediaUrl } from '../utils/assets.js';
import Loader from '../components/controlpanel/Loader.jsx';

const AdminManager = () => {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState('assignments'); // 'assignments' | 'nominees'
  const [categories, setCategories] = useState([]);
  const [nominees, setNominees] = useState([]);
  const [joins, setJoins] = useState([]); // [{ id, category_id, nominee_id }]
  const [loadingData, setLoadingData] = useState(false);
  const [banner, setBanner] = useState(null); // { type: 'ok' | 'err', text: string }

  // Estado tab "Categorías y Nominados"
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [draftNomineeIds, setDraftNomineeIds] = useState([]);
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [savingAssignments, setSavingAssignments] = useState(false);

  // Modal Categoría (crear / editar)
  const [categoryModal, setCategoryModal] = useState(null); // { mode: 'create' | 'edit', id?, name, admin }
  const [savingCategory, setSavingCategory] = useState(false);

  // Modal Participante (crear / editar)
  const [nomineeSearch, setNomineeSearch] = useState('');
  const [nomineeModal, setNomineeModal] = useState(null); // { mode: 'create' | 'edit', id?, name, img_url, video_url }
  const [savingNominee, setSavingNominee] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [photoUploadNote, setPhotoUploadNote] = useState('');

  // Modal confirmación de borrado
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'category' | 'nominee', id, name }
  const [deleting, setDeleting] = useState(false);

  // Sesión Supabase Auth
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data?.session || null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
      }
    );

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const notifyProjectorRefresh = useCallback(async () => {
    try {
      const chan = supabase.channel('presentation_control');
      await chan.subscribe();
      if (typeof chan.httpSend === 'function') {
        await chan.httpSend('refresh_catalog', { ts: Date.now() });
      } else {
        await chan.send({
          type: 'broadcast',
          event: 'refresh_catalog',
          payload: { ts: Date.now() },
        });
      }
      await supabase.removeChannel(chan);
    } catch (e) {
      console.warn('No se pudo avisar al proyector:', e);
    }
  }, []);

  const loadAllData = useCallback(async () => {
    setLoadingData(true);
    const [catsRes, nomsRes, joinsRes] = await Promise.all([
      supabase.from('categories').select('*').order('id', { ascending: true }),
      supabase.from('nominees').select('*').order('name', { ascending: true }),
      supabase.from('nominee_categories').select('id, category_id, nominee_id'),
    ]);

    if (catsRes.error || nomsRes.error || joinsRes.error) {
      console.error(catsRes.error || nomsRes.error || joinsRes.error);
      setBanner({
        type: 'err',
        text: 'No se pudieron cargar los datos de Supabase.',
      });
    } else {
      const nextCats = catsRes.data || [];
      setCategories(nextCats);
      setNominees(nomsRes.data || []);
      setJoins(joinsRes.data || []);

      setSelectedCategoryId((prev) => {
        if (prev && nextCats.some((c) => String(c.id) === String(prev))) {
          return prev;
        }
        return nextCats[0]?.id ?? null;
      });
    }
    setLoadingData(false);
  }, []);

  useEffect(() => {
    if (!session) return undefined;
    const t = setTimeout(() => {
      loadAllData();
    }, 0);
    return () => clearTimeout(t);
  }, [session, loadAllData]);

  // Sincronizar checkboxes al cambiar categoría o joins
  useEffect(() => {
    const t = setTimeout(() => {
      if (!selectedCategoryId) {
        setDraftNomineeIds([]);
        return;
      }
      const ids = joins
        .filter((j) => String(j.category_id) === String(selectedCategoryId))
        .map((j) => j.nominee_id);
      setDraftNomineeIds(ids);
    }, 0);
    return () => clearTimeout(t);
  }, [selectedCategoryId, joins]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setSigningIn(true);
    setAuthError('');

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setAuthError('Correo o contraseña incorrectos (verifica el usuario en Supabase Auth).');
    }
    setSigningIn(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setBanner(null);
  };

  const formatWriteError = (error, fallback) => {
    if (error?.code === '42501') {
      return 'Sin permiso de escritura (código 42501). Ejecuta el archivo supabase_rls_seguridad.sql actualizado en Supabase SQL Editor.';
    }
    return `${fallback}: ${error?.message || 'Error desconocido'}`;
  };

  // --- Asignación de nominados por categoría ---
  const savedCategoryNomineeIds = useMemo(() => {
    if (!selectedCategoryId) return [];
    return joins
      .filter((j) => String(j.category_id) === String(selectedCategoryId))
      .map((j) => j.nominee_id);
  }, [joins, selectedCategoryId]);

  const hasAssignmentChanges = useMemo(() => {
    const a = [...savedCategoryNomineeIds].sort((x, y) => x - y);
    const b = [...draftNomineeIds].sort((x, y) => x - y);
    if (a.length !== b.length) return true;
    return a.some((val, idx) => val !== b[idx]);
  }, [savedCategoryNomineeIds, draftNomineeIds]);

  const toggleNomineeInDraft = (nomineeId) => {
    setDraftNomineeIds((prev) =>
      prev.includes(nomineeId)
        ? prev.filter((id) => id !== nomineeId)
        : [...prev, nomineeId]
    );
  };

  const handleSaveAssignments = async () => {
    if (!selectedCategoryId) return;
    setSavingAssignments(true);
    setBanner(null);

    const toAdd = draftNomineeIds.filter(
      (id) => !savedCategoryNomineeIds.includes(id)
    );
    const toRemove = savedCategoryNomineeIds.filter(
      (id) => !draftNomineeIds.includes(id)
    );

    try {
      if (toRemove.length > 0) {
        const { error: delErr } = await supabase
          .from('nominee_categories')
          .delete()
          .eq('category_id', selectedCategoryId)
          .in('nominee_id', toRemove);
        if (delErr) throw delErr;
      }

      if (toAdd.length > 0) {
        const rows = toAdd.map((nominee_id) => ({
          category_id: selectedCategoryId,
          nominee_id,
        }));
        const { error: insErr } = await supabase
          .from('nominee_categories')
          .insert(rows);
        if (insErr) throw insErr;
      }

      await loadAllData();
      await notifyProjectorRefresh();
      setBanner({
        type: 'ok',
        text: 'Nominados de la categoría actualizados correctamente.',
      });
    } catch (err) {
      console.error(err);
      setBanner({
        type: 'err',
        text: formatWriteError(err, 'No se pudieron guardar los nominados'),
      });
    } finally {
      setSavingAssignments(false);
    }
  };

  // --- CRUD Categorías ---
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryModal?.name?.trim()) return;
    setSavingCategory(true);
    setBanner(null);

    const payload = {
      name: categoryModal.name.trim(),
      admin: Boolean(categoryModal.admin),
    };

    try {
      if (categoryModal.mode === 'create') {
        const { data, error } = await supabase
          .from('categories')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        setSelectedCategoryId(data.id);
        setBanner({ type: 'ok', text: `Categoría "${data.name}" creada.` });
      } else {
        const { error } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', categoryModal.id);
        if (error) throw error;
        setBanner({ type: 'ok', text: `Categoría "${payload.name}" actualizada.` });
      }

      setCategoryModal(null);
      await loadAllData();
      await notifyProjectorRefresh();
    } catch (err) {
      console.error(err);
      setBanner({
        type: 'err',
        text: formatWriteError(err, 'No se pudo guardar la categoría'),
      });
    } finally {
      setSavingCategory(false);
    }
  };

  // --- Subida de foto desde el equipo/celular ---
  const processImageForUpload = async (file, cutBackground) => {
    let sourceBlob = file;
    let bgRemoved = false;
    let bgFallback = false;

    if (cutBackground) {
      try {
        const { removeBackground } = await import('@imgly/background-removal');
        sourceBlob = await removeBackground(file);
        bgRemoved = true;
      } catch (bgErr) {
        console.warn('No se pudo quitar el fondo automáticamente:', bgErr);
        sourceBlob = file;
        bgFallback = true;
      }
    }

    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(sourceBlob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas no disponible'));
          return;
        }

        let placedCutout = false;
        if (bgRemoved) {
          const preScale = Math.min(1, 1200 / Math.max(img.width, img.height));
          const tmpW = Math.max(1, Math.round(img.width * preScale));
          const tmpH = Math.max(1, Math.round(img.height * preScale));
          const tmpCanvas = document.createElement('canvas');
          tmpCanvas.width = tmpW;
          tmpCanvas.height = tmpH;
          const tmpCtx = tmpCanvas.getContext('2d');

          if (tmpCtx) {
            tmpCtx.drawImage(img, 0, 0, tmpW, tmpH);
            const { data } = tmpCtx.getImageData(0, 0, tmpW, tmpH);
            let minX = tmpW;
            let minY = tmpH;
            let maxX = -1;
            let maxY = -1;

            for (let y = 0; y < tmpH; y += 1) {
              for (let x = 0; x < tmpW; x += 1) {
                if (data[(y * tmpW + x) * 4 + 3] > 24) {
                  if (x < minX) minX = x;
                  if (x > maxX) maxX = x;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                }
              }
            }

            if (maxX >= minX && maxY >= minY) {
              const cropW = maxX - minX + 1;
              const cropH = maxY - minY + 1;
              const canvasW = 750;
              const canvasH = 600; // Proporción 1.25:1 compatible con PopoutAvatar
              const topPad = 15;
              const targetH = canvasH - topPad;

              let scale = targetH / cropH;
              let drawW = Math.round(cropW * scale);
              let drawH = targetH;
              if (drawW > canvasW) {
                scale = canvasW / cropW;
                drawW = canvasW;
                drawH = Math.round(cropH * scale);
              }

              const dx = Math.round((canvasW - drawW) / 2);
              const dy = canvasH - drawH;

              canvas.width = canvasW;
              canvas.height = canvasH;
              ctx.clearRect(0, 0, canvasW, canvasH);
              ctx.drawImage(tmpCanvas, minX, minY, cropW, cropH, dx, dy, drawW, drawH);
              placedCutout = true;
            }
          }
        }

        if (!placedCutout) {
          const maxW = 700;
          const maxH = 840;
          const ratio = Math.min(1, maxW / img.width, maxH / img.height);
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);
        }

        const mime = 'image/webp';
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('No se pudo procesar la imagen'));
              return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
              resolve({ blob, dataUrl: reader.result, mime, bgRemoved, bgFallback });
            };
            reader.onerror = () => reject(new Error('Error leyendo imagen'));
            reader.readAsDataURL(blob);
          },
          mime,
          0.86
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Archivo de imagen inválido'));
      };
      img.src = objectUrl;
    });
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingPhoto(true);
    setPhotoUploadNote(
      autoRemoveBg
        ? 'Quitando fondo y procesando (la primera vez puede tardar unos segundos)...'
        : 'Procesando y subiendo foto...'
    );

    try {
      const { blob, dataUrl, mime, bgRemoved, bgFallback } =
        await processImageForUpload(file, autoRemoveBg);
      const safeName = (nomineeModal?.name || file.name || 'nominado')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const filePath = `${safeName || 'nominado'}-${Date.now()}.webp`;

      const { error: upErr } = await supabase.storage
        .from('nominados')
        .upload(filePath, blob, { upsert: true, contentType: mime });

      const cutSuffix = bgRemoved
        ? ' (fondo recortado automáticamente)'
        : bgFallback
          ? ' (sin recorte automático de fondo)'
          : '';

      if (!upErr) {
        const { data: pub } = supabase.storage
          .from('nominados')
          .getPublicUrl(filePath);
        if (pub?.publicUrl) {
          setNomineeModal((prev) =>
            prev ? { ...prev, img_url: pub.publicUrl } : prev
          );
          setPhotoUploadNote(`Foto subida a Supabase Storage${cutSuffix}.`);
          return;
        }
      }

      // Respaldo automático si aún no existe el bucket "nominados"
      setNomineeModal((prev) => (prev ? { ...prev, img_url: dataUrl } : prev));
      setPhotoUploadNote(
        `Foto cargada y optimizada${cutSuffix}. Ya puedes guardar el participante.`
      );
    } catch (err) {
      console.error(err);
      setPhotoUploadNote('No se pudo leer esa imagen. Prueba con JPG, PNG o WebP.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // --- CRUD Participantes ---
  const handleSaveNominee = async (e) => {
    e.preventDefault();
    if (!nomineeModal?.name?.trim()) return;
    setSavingNominee(true);
    setBanner(null);

    const payload = {
      name: nomineeModal.name.trim(),
      img_url: nomineeModal.img_url?.trim() || null,
      video_url: nomineeModal.video_url?.trim() || null,
    };

    try {
      if (nomineeModal.mode === 'create') {
        const { error } = await supabase.from('nominees').insert(payload);
        if (error) throw error;
        setBanner({ type: 'ok', text: `Participante "${payload.name}" agregado.` });
      } else {
        const { error } = await supabase
          .from('nominees')
          .update(payload)
          .eq('id', nomineeModal.id);
        if (error) throw error;
        setBanner({ type: 'ok', text: `Participante "${payload.name}" actualizado.` });
      }

      setNomineeModal(null);
      await loadAllData();
      await notifyProjectorRefresh();
    } catch (err) {
      console.error(err);
      setBanner({
        type: 'err',
        text: formatWriteError(err, 'No se pudo guardar el participante'),
      });
    } finally {
      setSavingNominee(false);
    }
  };

  // --- Eliminar Categoría o Participante ---
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setBanner(null);

    try {
      if (deleteTarget.type === 'category') {
        // Desvincular presentation_state si estaba seleccionada
        await supabase
          .from('presentation_state')
          .update({ current_category_id: null, current_view: 'title' })
          .eq('id', 1)
          .eq('current_category_id', deleteTarget.id);

        const { error: vErr } = await supabase
          .from('votes')
          .delete()
          .eq('category_id', deleteTarget.id);
        if (vErr) throw vErr;

        const { error: jErr } = await supabase
          .from('nominee_categories')
          .delete()
          .eq('category_id', deleteTarget.id);
        if (jErr) throw jErr;

        const { error: cErr } = await supabase
          .from('categories')
          .delete()
          .eq('id', deleteTarget.id);
        if (cErr) throw cErr;

        setBanner({
          type: 'ok',
          text: `Categoría "${deleteTarget.name}" eliminada.`,
        });
      } else {
        const { error: vErr } = await supabase
          .from('votes')
          .delete()
          .eq('nominee_id', deleteTarget.id);
        if (vErr) throw vErr;

        const { error: jErr } = await supabase
          .from('nominee_categories')
          .delete()
          .eq('nominee_id', deleteTarget.id);
        if (jErr) throw jErr;

        const { error: nErr } = await supabase
          .from('nominees')
          .delete()
          .eq('id', deleteTarget.id);
        if (nErr) throw nErr;

        setBanner({
          type: 'ok',
          text: `Participante "${deleteTarget.name}" eliminado.`,
        });
      }

      setDeleteTarget(null);
      await loadAllData();
      await notifyProjectorRefresh();
    } catch (err) {
      console.error(err);
      setBanner({
        type: 'err',
        text: formatWriteError(err, 'No se pudo completar la eliminación'),
      });
    } finally {
      setDeleting(false);
    }
  };

  const selectedCategory = categories.find(
    (c) => String(c.id) === String(selectedCategoryId)
  );

  const filteredAssignmentNominees = useMemo(() => {
    const q = assignmentSearch.trim().toLowerCase();
    if (!q) return nominees;
    return nominees.filter((n) => n.name.toLowerCase().includes(q));
  }, [nominees, assignmentSearch]);

  const filteredNominees = useMemo(() => {
    const q = nomineeSearch.trim().toLowerCase();
    if (!q) return nominees;
    return nominees.filter((n) => n.name.toLowerCase().includes(q));
  }, [nominees, nomineeSearch]);

  if (authLoading) {
    return <Loader text="Verificando sesión de administrador..." />;
  }

  // --- Pantalla de Login ---
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950/75 backdrop-blur-sm text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-slate-900/90 border border-amber-300/30 p-7 shadow-2xl space-y-6">
          <div className="flex items-center justify-between">
            <Link
              to="/control"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-amber-200 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Volver al Control
            </Link>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              Acceso protegido
            </span>
          </div>

          <div className="text-center space-y-1.5">
            <h1 className="text-2xl font-extrabold text-amber-200">
              Gestor de Premios IEC
            </h1>
            <p className="text-xs text-slate-300">
              Inicia sesión con tu usuario de Supabase para crear o editar participantes y categorías.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Correo de administrador
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@tuiglesia.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-white text-sm focus:outline-none focus:border-amber-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-white text-sm focus:outline-none focus:border-amber-300"
              />
            </div>

            {authError && (
              <div className="rounded-xl bg-red-950/70 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-200">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 hover:from-amber-300 hover:to-yellow-200 shadow-lg transition disabled:opacity-60"
            >
              {signingIn ? 'Ingresando...' : 'Entrar al gestor'}
            </button>
          </form>

          <p className="text-[11px] text-slate-400 text-center leading-relaxed">
            Para crear tu acceso: entra a Supabase → <strong>Authentication → Users → Add user</strong> (marca &quot;Auto Confirm User&quot;).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950/75 backdrop-blur-sm text-white flex flex-col">
      {/* Header */}
      <header className="px-4 sm:px-6 py-4 border-b border-amber-300/15 bg-slate-950/75 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/control"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Panel en vivo
            </Link>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-amber-300">
                Editor de Categorías y Participantes
              </h1>
              <p className="text-xs text-slate-300">
                Conectado como {session.user?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-200 transition"
            >
              <LogOut className="w-4 h-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 py-6 max-w-6xl w-full mx-auto flex flex-col gap-5">
        {banner && (
          <div
            className={`rounded-2xl px-4 py-3 text-sm border flex items-center justify-between gap-3 ${
              banner.type === 'ok'
                ? 'bg-emerald-950/70 border-emerald-400/45 text-emerald-200'
                : 'bg-red-950/70 border-red-400/45 text-red-200'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="p-1 hover:bg-white/10 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Pestañas */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('assignments')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
              activeTab === 'assignments'
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg'
                : 'bg-slate-900/70 border-white/15 text-slate-200 hover:bg-slate-800/80'
            }`}
          >
            <FolderKanban className="w-4 h-4" />
            Categorías y sus Nominados ({categories.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('nominees')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
              activeTab === 'nominees'
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-lg'
                : 'bg-slate-900/70 border-white/15 text-slate-200 hover:bg-slate-800/80'
            }`}
          >
            <Users className="w-4 h-4" />
            Participantes / Fotos ({nominees.length})
          </button>
        </div>

        {loadingData ? (
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-10 text-center text-amber-200 animate-pulse">
            Cargando categorías y participantes...
          </div>
        ) : activeTab === 'assignments' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Columna izquierda: Categorías */}
            <section className="lg:col-span-5 bg-slate-900/75 backdrop-blur-md border border-white/15 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-amber-200">
                  Categorías
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setCategoryModal({ mode: 'create', name: '', admin: false })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition"
                >
                  <Plus className="w-4 h-4" />
                  Nueva categoría
                </button>
              </div>

              <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
                {categories.map((cat) => {
                  const isSelected = String(cat.id) === String(selectedCategoryId);
                  const count = joins.filter(
                    (j) => String(j.category_id) === String(cat.id)
                  ).length;

                  return (
                    <div
                      key={cat.id}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition ${
                        isSelected
                          ? 'bg-amber-400/15 border-amber-300/60'
                          : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-white truncate">
                            {cat.name}
                          </span>
                          {cat.admin && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-purple-500/25 border border-purple-400/40 text-purple-200 text-[10px] font-bold shrink-0">
                              <ShieldCheck className="w-3 h-3" />
                              ADMIN
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {count} {count === 1 ? 'nominado' : 'nominados'}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryModal({
                              mode: 'edit',
                              id: cat.id,
                              name: cat.name,
                              admin: Boolean(cat.admin),
                            })
                          }
                          className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200"
                          title="Editar categoría"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              type: 'category',
                              id: cat.id,
                              name: cat.name,
                            })
                          }
                          className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-200"
                          title="Eliminar categoría"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Columna derecha: Selector visual de nominados */}
            <section className="lg:col-span-7 bg-slate-900/75 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 space-y-4">
              {!selectedCategory ? (
                <p className="text-sm text-slate-300 text-center py-10">
                  Crea o selecciona una categoría a la izquierda para elegir sus nominados.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-amber-300 font-semibold">
                        Nominados en
                      </p>
                      <h2 className="text-xl font-extrabold text-white">
                        {selectedCategory.name}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveAssignments}
                      disabled={savingAssignments || !hasAssignmentChanges}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition ${
                        hasAssignmentChanges
                          ? 'bg-gradient-to-r from-emerald-400 to-emerald-500 text-slate-950 shadow-lg hover:from-emerald-300 hover:to-emerald-400'
                          : 'bg-white/10 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Save className="w-4 h-4" />
                      {savingAssignments
                        ? 'Guardando...'
                        : hasAssignmentChanges
                        ? `Guardar (${draftNomineeIds.length})`
                        : `Guardado (${draftNomineeIds.length})`}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={assignmentSearch}
                        onChange={(e) => setAssignmentSearch(e.target.value)}
                        placeholder="Buscar participante..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-300"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setDraftNomineeIds([])}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300"
                    >
                      Limpiar selección
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[55vh] overflow-y-auto pr-1">
                    {filteredAssignmentNominees.map((nom) => {
                      const checked = draftNomineeIds.includes(nom.id);

                      return (
                        <button
                          key={nom.id}
                          type="button"
                          onClick={() => toggleNomineeInDraft(nom.id)}
                          className={`relative rounded-xl p-3 border flex flex-col items-center text-center transition ${
                            checked
                              ? 'bg-emerald-500/20 border-emerald-400 shadow-md'
                              : 'bg-white/5 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          {checked && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute top-2 right-2" />
                          )}
                          <div className="w-14 h-14 rounded-full overflow-hidden border border-amber-300/50 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.25),rgba(127,29,29,0.5)_55%,rgba(2,6,23,0.95))] flex items-center justify-center mb-2">
                            {nom.img_url ? (
                              <img
                                src={mediaUrl(nom.img_url)}
                                alt={nom.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <User className="w-6 h-6 text-slate-400" />
                            )}
                          </div>
                          <span className="text-xs font-bold text-white leading-tight">
                            {nom.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </div>
        ) : (
          /* Pestaña Participantes */
          <section className="bg-slate-900/75 backdrop-blur-md border border-white/15 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={nomineeSearch}
                  onChange={(e) => setNomineeSearch(e.target.value)}
                  placeholder="Buscar participante por nombre..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-300"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setPhotoUploadNote('');
                  setNomineeModal({
                    mode: 'create',
                    name: '',
                    img_url: '',
                    video_url: '',
                  });
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold transition shadow-lg"
              >
                <Plus className="w-4 h-4" />
                Nuevo participante
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredNominees.map((nom) => (
                <div
                  key={nom.id}
                  className="rounded-xl bg-white/5 border border-white/10 p-3.5 flex items-center gap-3"
                >
                  <div className="w-14 h-14 rounded-full overflow-hidden border border-amber-300/60 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))] flex items-center justify-center shrink-0">
                    {nom.img_url ? (
                      <img
                        src={mediaUrl(nom.img_url)}
                        alt={nom.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-6 h-6 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {nom.name}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {nom.img_url || 'Sin foto'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoUploadNote('');
                        setNomineeModal({
                          mode: 'edit',
                          id: nom.id,
                          name: nom.name,
                          img_url: nom.img_url || '',
                          video_url: nom.video_url || '',
                        });
                      }}
                      className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-200"
                      title="Editar participante"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          type: 'nominee',
                          id: nom.id,
                          name: nom.name,
                        })
                      }
                      className="p-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-200"
                      title="Eliminar participante"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Modal Categoría */}
      {categoryModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCategory}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-amber-300/30 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-amber-200">
                {categoryModal.mode === 'create'
                  ? 'Nueva categoría'
                  : 'Editar categoría'}
              </h3>
              <button
                type="button"
                onClick={() => setCategoryModal(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nombre de la categoría
              </label>
              <input
                type="text"
                required
                value={categoryModal.name}
                onChange={(e) =>
                  setCategoryModal({ ...categoryModal, name: e.target.value })
                }
                placeholder="Ej. MEJOR COMEDIANTE 2026"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-white text-sm focus:outline-none focus:border-amber-300"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={categoryModal.admin}
                onChange={(e) =>
                  setCategoryModal({ ...categoryModal, admin: e.target.checked })
                }
                className="w-4 h-4 accent-purple-500"
              />
              Categoría solo ADMIN (votación restringida a ?admin=true)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCategoryModal(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingCategory}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 disabled:opacity-60"
              >
                {savingCategory ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Participante con Selector Visual de Fotos */}
      {nomineeModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNominee}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-900 border border-amber-300/30 p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-amber-200">
                {nomineeModal.mode === 'create'
                  ? 'Nuevo participante'
                  : 'Editar participante'}
              </h3>
              <button
                type="button"
                onClick={() => setNomineeModal(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-amber-300 bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.28),rgba(127,29,29,0.55)_55%,rgba(2,6,23,0.95))] flex items-center justify-center shrink-0">
                {nomineeModal.img_url ? (
                  <img
                    src={mediaUrl(nomineeModal.img_url)}
                    alt={nomineeModal.name || 'Vista previa'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-8 h-8 text-slate-400" />
                )}
              </div>

              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={nomineeModal.name}
                  onChange={(e) =>
                    setNomineeModal({ ...nomineeModal, name: e.target.value })
                  }
                  placeholder="Ej. CAMILA PEREZ"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/15 text-white text-sm focus:outline-none focus:border-amber-300"
                />
              </div>
            </div>

            {/* Subir foto desde dispositivo */}
            <div className="rounded-2xl bg-slate-950/60 border border-amber-300/25 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-amber-200">
                    ¿Foto nueva desde tu PC o celular?
                  </p>
                  <p className="text-[11px] text-slate-300">
                    {photoUploadNote || 'Sube una imagen JPG, PNG o WebP y se aplicará directo.'}
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer transition shrink-0">
                  <Upload className="w-4 h-4" />
                  {uploadingPhoto
                    ? autoRemoveBg
                      ? 'Recortando...'
                      : 'Subiendo...'
                    : 'Subir foto'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoRemoveBg}
                  disabled={uploadingPhoto}
                  onChange={(e) => setAutoRemoveBg(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-amber-400 focus:ring-amber-400"
                />
                Quitar fondo automáticamente (ideal para efecto 3D en el círculo)
              </label>
            </div>

            <div>
              <p className="text-xs font-semibold text-amber-200 mb-2">
                O elige una foto sin fondo de la galería:
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-52 overflow-y-auto p-2 rounded-2xl bg-slate-950/70 border border-white/10">
                {AVAILABLE_CUTOUTS.map((item) => {
                  const isPicked = nomineeModal.img_url === item.path;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() =>
                        setNomineeModal({ ...nomineeModal, img_url: item.path })
                      }
                      className={`relative rounded-xl p-1.5 border flex flex-col items-center gap-1 transition ${
                        isPicked
                          ? 'bg-amber-400/20 border-amber-300'
                          : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {isPicked && (
                        <Check className="w-3.5 h-3.5 text-amber-300 absolute top-1 right-1" />
                      )}
                      <img
                        src={mediaUrl(item.path)}
                        alt={item.label}
                        className="w-11 h-11 rounded-full object-cover bg-slate-900"
                        loading="lazy"
                      />
                      <span className="text-[10px] text-slate-200 truncate w-full text-center">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Ruta o URL de foto (opcional)
                </label>
                <input
                  type="text"
                  value={nomineeModal.img_url}
                  onChange={(e) =>
                    setNomineeModal({ ...nomineeModal, img_url: e.target.value })
                  }
                  placeholder="images/cutouts/..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-slate-200 focus:outline-none focus:border-amber-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  URL de video presentación (opcional)
                </label>
                <input
                  type="text"
                  value={nomineeModal.video_url}
                  onChange={(e) =>
                    setNomineeModal({
                      ...nomineeModal,
                      video_url: e.target.value,
                    })
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-slate-200 focus:outline-none focus:border-amber-300"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNomineeModal(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingNominee || uploadingPhoto}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 disabled:opacity-60"
              >
                {savingNominee ? 'Guardando...' : uploadingPhoto ? 'Subiendo foto...' : 'Guardar participante'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Confirmar Eliminación */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-red-400/40 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-red-300">
              ¿Eliminar {deleteTarget.type === 'category' ? 'categoría' : 'participante'}?
            </h3>
            <p className="text-sm text-slate-300">
              Se eliminará <strong>{deleteTarget.name}</strong> junto con sus asignaciones y votos asociados. Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-500 text-white disabled:opacity-60"
              >
                {deleting ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminManager;
