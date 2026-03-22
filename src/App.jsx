
import { useState, useRef, useEffect, useCallback, useMemo, memo } from "react";
 
// ─── Constants ────────────────────────────────────────────────────────────────
const API = "https://api.anthropic.com/v1/messages";
const STORE_KEY = "lingua_coach_v3";
 
const LANGUAGES = [
  { id: "espagnol",  label: "Espagnol",  flag: "🇪🇸", code: "es-ES", color: "#FF6B6B" },
  { id: "coréen",    label: "Coréen",    flag: "🇰🇷", code: "ko-KR", color: "#4ECDC4" },
  { id: "anglais",   label: "Anglais",   flag: "🇺🇸", code: "en-US", color: "#45B7D1" },
  { id: "portugais", label: "Portugais", flag: "🇧🇷", code: "pt-BR", color: "#96CEB4" },
];
 
const CURRICULUM = {
  espagnol: [
    { id: "alphabet",    icon: "🔤", title: "Alphabet & Sons",     desc: "Lettres, accents, prononciation de base" },
    { id: "bases",       icon: "👋", title: "Salutations",         desc: "Hola, gracias, por favor…" },
    { id: "vocabulaire", icon: "📖", title: "Vocabulaire Essentiel",desc: "Chiffres, couleurs, famille" },
    { id: "grammaire1",  icon: "⚙️", title: "Grammaire Niveau 1",  desc: "Ser/Estar, articles, genre" },
    { id: "grammaire2",  icon: "🔧", title: "Grammaire Niveau 2",  desc: "Passé, futur, subjonctif" },
    { id: "expressions", icon: "💬", title: "Expressions Courantes",desc: "Phrases du quotidien, idiomes" },
    { id: "culture",     icon: "🌍", title: "Culture & Contexte",  desc: "Pays hispaniques, traditions" },
  ],
  coréen: [
    { id: "hangul",       icon: "한", title: "Hangul — L'Alphabet",  desc: "Voyelles, consonnes, syllabes" },
    { id: "prononciation",icon: "🔊", title: "Prononciation",        desc: "Sons spéciaux, règles de lecture" },
    { id: "bases",        icon: "👋", title: "Salutations & Politesse",desc: "Niveaux de politesse essentiels" },
    { id: "vocabulaire",  icon: "📖", title: "Vocabulaire Essentiel",desc: "Chiffres sino/coréen, couleurs" },
    { id: "grammaire1",   icon: "⚙️", title: "Grammaire Niveau 1",  desc: "Structure SOV, particules, verbes" },
    { id: "grammaire2",   icon: "🔧", title: "Grammaire Niveau 2",  desc: "Conjugaisons formelles/informelles" },
    { id: "culture",      icon: "🌍", title: "Culture Coréenne",    desc: "K-drama, K-pop, société" },
  ],
  anglais: [
    { id: "alphabet",    icon: "🔤", title: "Sons & Phonétique",   desc: "API, sons difficiles pour francophones" },
    { id: "bases",       icon: "👋", title: "Salutations & Bases", desc: "Hello, please, small talk" },
    { id: "vocabulaire", icon: "📖", title: "Vocabulaire Essentiel",desc: "Les 500 mots les plus fréquents" },
    { id: "grammaire1",  icon: "⚙️", title: "Grammaire Niveau 1",  desc: "Temps simples, articles, pronoms" },
    { id: "grammaire2",  icon: "🔧", title: "Grammaire Niveau 2",  desc: "Modaux, présent parfait, conditionnels" },
    { id: "expressions", icon: "💬", title: "Expressions & Idioms", desc: "Phrasal verbs, slang, idiomes" },
    { id: "culture",     icon: "🌍", title: "Cultures Anglophones", desc: "US vs UK, humour, références" },
  ],
  portugais: [
    { id: "alphabet",    icon: "🔤", title: "Phonétique & Sons",   desc: "Nasales, liaisons, accents" },
    { id: "bases",       icon: "👋", title: "Salutations & Bases", desc: "Olá, obrigado, expressions" },
    { id: "vocabulaire", icon: "📖", title: "Vocabulaire Essentiel",desc: "Chiffres, couleurs, famille" },
    { id: "grammaire1",  icon: "⚙️", title: "Grammaire Niveau 1",  desc: "Ser/Estar/Ter, genre, articles" },
    { id: "grammaire2",  icon: "🔧", title: "Grammaire Niveau 2",  desc: "Subjonctif, temps verbaux" },
    { id: "expressions", icon: "💬", title: "Expressions Brésiliennes",desc: "Gírias, culture populaire" },
    { id: "culture",     icon: "🌍", title: "Culture Brésilienne", desc: "Musique, cuisine, fêtes" },
  ],
};
 
const TABS = [
  { id: "parcours",      label: "Parcours",     icon: "🎓" },
  { id: "prononciation", label: "Prononciation",icon: "🎤" },
  { id: "correction",    label: "Correction",   icon: "✍️" },
  { id: "conversation",  label: "Conversation", icon: "💬" },
  { id: "flashcards",    label: "Flashcards",   icon: "🃏" },
  { id: "quiz",          label: "Quiz",         icon: "📝" },
];
 
// ─── API ──────────────────────────────────────────────────────────────────────
const cache = new Map();
 
async function callClaude(messages, system, maxTokens = 1200) {
  const key = system.slice(0, 40) + JSON.stringify(messages).slice(0, 60);
  if (cache.has(key)) return cache.get(key);
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: maxTokens, system, messages }),
  });
  const data = await res.json();
  const text = data.content?.[0]?.text || "";
  if (messages.length === 1) cache.set(key, text); // cache single-turn only
  return text;
}
 
// ─── Storage ──────────────────────────────────────────────────────────────────
async function loadProgress() {
  try { const r = await window.storage.get(STORE_KEY); return r ? JSON.parse(r.value) : {}; }
  catch { return {}; }
}
async function saveProgress(data) {
  try { await window.storage.set(STORE_KEY, JSON.stringify(data)); } catch {}
}
 
// ─── Shared Components ────────────────────────────────────────────────────────
const Spinner = () => <span className="spinner" />;
 
const SectionHeader = memo(({ icon, title, subtitle }) => (
  <div className="section-header">
    <div className="section-icon-wrap">{icon}</div>
    <div><h2 className="section-title">{title}</h2><p className="section-sub">{subtitle}</p></div>
  </div>
));
 
// ════════════════════════════════════════════════════════════════════════════
// PARCOURS TAB
// ════════════════════════════════════════════════════════════════════════════
const ParcourTab = memo(({ lang, progress, onProgress }) => {
  const curriculum = CURRICULUM[lang.id] || [];
  const [activeMod, setActiveMod] = useState(null);
  const [lesson, setLesson] = useState("");
  const [loading, setLoading] = useState(false);
  const modProgress = progress[lang.id]?.modules || {};
  const doneCount = Object.values(modProgress).filter(Boolean).length;
 
  async function loadLesson(mod) {
    setActiveMod(mod); setLesson(""); setLoading(true);
    const cached = progress[lang.id]?.lessons?.[mod.id];
    if (cached) { setLesson(cached); setLoading(false); return; }
    const text = await callClaude(
      [{ role: "user", content: `Crée une leçon complète sur "${mod.title}" pour apprendre le ${lang.label} (débutant absolu francophone). Contenu : introduction, points clés avec exemples, tableaux si utile, exercices courts, résumé. Sois pédagogue et encourageant. Réponds en français.` }],
      `Tu es un professeur de ${lang.label} expert et passionné pour débutants francophones.`, 2000
    );
    setLesson(text);
    const newP = { ...progress, [lang.id]: { ...progress[lang.id], lessons: { ...(progress[lang.id]?.lessons || {}), [mod.id]: text } } };
    onProgress(newP); setLoading(false);
  }
 
  function markDone(modId) {
    const newP = { ...progress, [lang.id]: { ...(progress[lang.id] || {}), modules: { ...modProgress, [modId]: true } } };
    onProgress(newP);
  }
 
  if (activeMod) return (
    <div className="tab-content fade-in">
      <button className="ghost-btn" onClick={() => setActiveMod(null)}>← Retour aux modules</button>
      <div className="lesson-card">
        <div className="lesson-card-header">
          <span className="lesson-mod-icon">{activeMod.icon}</span>
          <h3 className="lesson-mod-title">{activeMod.title}</h3>
        </div>
        {loading
          ? <div className="loading-state"><Spinner /><span>Génération de ta leçon…</span></div>
          : <>
              <div className="lesson-body">{lesson}</div>
              {!modProgress[activeMod.id] && (
                <button className="primary-btn" onClick={() => { markDone(activeMod.id); setActiveMod(null); }}>
                  ✅ Leçon terminée — Continuer
                </button>
              )}
            </>
        }
      </div>
    </div>
  );
 
  return (
    <div className="tab-content fade-in">
      <SectionHeader icon="🎓" title={`Parcours ${lang.label}`} subtitle={`${doneCount} / ${curriculum.length} modules complétés`} />
      <div className="xp-bar-wrap">
        <div className="xp-bar-track">
          <div className="xp-bar-fill" style={{ width: `${(doneCount / curriculum.length) * 100}%` }} />
        </div>
        <span className="xp-label">{Math.round((doneCount / curriculum.length) * 100)}%</span>
      </div>
      <div className="module-list">
        {curriculum.map((mod, i) => {
          const done = modProgress[mod.id];
          const locked = i > 0 && !modProgress[curriculum[i - 1].id] && i > doneCount;
          return (
            <button key={mod.id} className={`module-row ${done ? "mod-done" : ""} ${locked ? "mod-locked" : ""}`} onClick={() => !locked && loadLesson(mod)} disabled={locked}>
              <div className={`mod-badge ${done ? "badge-done" : locked ? "badge-locked" : "badge-open"}`}>
                {done ? "✓" : locked ? "🔒" : <span className="mod-num">{i + 1}</span>}
              </div>
              <div className="mod-info">
                <span className="mod-icon">{mod.icon}</span>
                <div><div className="mod-title">{mod.title}</div><div className="mod-desc">{mod.desc}</div></div>
              </div>
              {!locked && <span className="mod-arrow">›</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
});
 
// ════════════════════════════════════════════════════════════════════════════
// PRONONCIATION TAB
// ════════════════════════════════════════════════════════════════════════════
const PrononciationTab = memo(({ lang }) => {
  const [phrase, setPhrase] = useState("");
  const [generated, setGenerated] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recogRef = useRef(null);
 
  async function generatePhrase() {
    if (!phrase.trim()) return;
    setLoading(true); setGenerated(null); setTranscript(""); setAnalysis("");
    const text = await callClaude(
      [{ role: "user", content: `Phrase simple en ${lang.label} sur le thème : "${phrase}". Niveau débutant. JSON uniquement : {"phrase":"...","phonetique":"...","traduction":"..."}` }],
      `Coach de prononciation ${lang.label}. Réponds UNIQUEMENT en JSON valide sans markdown.`
    );
    try { setGenerated(JSON.parse(text.replace(/```json|```/g, "").trim())); }
    catch { setGenerated({ phrase: text, phonetique: "", traduction: "" }); }
    setLoading(false);
  }
 
  function speak(text) {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = lang.code; utt.rate = 0.75;
    const voices = synth.getVoices();
    const v = voices.find(v => v.lang.startsWith(lang.code.split("-")[0]));
    if (v) utt.voice = v;
    utt.onstart = () => setSpeaking(true);
    utt.onend = () => setSpeaking(false);
    synth.speak(utt);
  }
 
  function toggleRec() {
    if (recording) { recogRef.current?.stop(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Utilise Chrome ou Edge pour la reconnaissance vocale."); return; }
    const r = new SR();
    r.lang = lang.code; r.interimResults = false;
    r.onresult = e => setTranscript(e.results[0][0].transcript);
    r.onend = () => setRecording(false);
    r.start(); recogRef.current = r; setRecording(true);
    setTranscript(""); setAnalysis("");
  }
 
  useEffect(() => {
    if (!transcript || !generated) return;
    setAnalyzing(true);
    callClaude(
      [{ role: "user", content: `Phrase cible : "${generated.phrase}"\nTranscription : "${transcript}"\nAnalyse la prononciation, donne des conseils concrets et encourageants. Court, en français.` }],
      `Coach de prononciation bienveillant en ${lang.label}.`
    ).then(t => { setAnalysis(t); setAnalyzing(false); });
  }, [transcript]);
 
  return (
    <div className="tab-content fade-in">
      <SectionHeader icon="🎤" title="Prononciation" subtitle="Écoute → Répète → L'IA t'analyse" />
      <div className="glass-input-row">
        <input className="glass-input" placeholder={`Un mot ou thème en ${lang.label}…`} value={phrase} onChange={e => setPhrase(e.target.value)} onKeyDown={e => e.key === "Enter" && generatePhrase()} />
        <button className="primary-btn compact" onClick={generatePhrase} disabled={loading || !phrase.trim()}>{loading ? <Spinner /> : "Générer"}</button>
      </div>
 
      {generated && (
        <div className="pronon-stage">
          <div className="pronon-phrase-big">{generated.phrase}</div>
          {generated.phonetique && <div className="pronon-phonetic">/{generated.phonetique}/</div>}
          <div className="pronon-translation">{generated.traduction}</div>
          <div className="pronon-btns">
            <button className={`pronon-btn listen ${speaking ? "active" : ""}`} onClick={() => speak(generated.phrase)}>
              <span className="btn-icon">🔊</span>
              <span>{speaking ? "En cours…" : "Écouter"}</span>
            </button>
            <button className={`pronon-btn repeat ${recording ? "pulsing" : ""}`} onClick={toggleRec}>
              <span className="btn-icon">{recording ? "⏹" : "🎙"}</span>
              <span>{recording ? "Stop" : "Répéter"}</span>
            </button>
          </div>
          {recording && (
            <div className="rec-wave">
              {[...Array(5)].map((_, i) => <div key={i} className="wave-bar" style={{ animationDelay: `${i * 0.1}s` }} />)}
              <span>Enregistrement…</span>
            </div>
          )}
          {transcript && (
            <div className="transcript-pill">
              <span className="transcript-icon">🗣</span>
              <span>"{transcript}"</span>
            </div>
          )}
          {analyzing && <div className="loading-state"><Spinner /><span>Analyse vocale…</span></div>}
          {analysis && <div className="result-panel"><div className="result-tag">Analyse</div><div className="result-body">{analysis}</div></div>}
        </div>
      )}
    </div>
  );
});
 
// ════════════════════════════════════════════════════════════════════════════
// CORRECTION TAB
// ════════════════════════════════════════════════════════════════════════════
const CorrectionTab = memo(({ lang }) => {
  const [input, setInput] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
 
  async function handle() {
    if (!input.trim()) return;
    setLoading(true); setResult(null);
    const text = await callClaude(
      [{ role: "user", content: input }],
      `Coach de langue bienveillant en ${lang.label}. Utilisateur débutant. Tu : 1) Indiques si c'est correct, 2) Donnes la version corrigée, 3) Expliques les erreurs simplement en français, 4) Encourages. Sois concis et positif.`
    );
    setResult(text); setLoading(false);
  }
 
  return (
    <div className="tab-content fade-in">
      <SectionHeader icon="✍️" title="Correction" subtitle={`Écris en ${lang.label}, l'IA t'explique tout`} />
      <div className="write-zone">
        <textarea className="write-area" placeholder={`Écris ta phrase en ${lang.label}…`} value={input} onChange={e => setInput(e.target.value)} rows={4} />
        <div className="write-footer">
          <span className="char-count">{input.length} caractères</span>
          <button className="primary-btn compact" onClick={handle} disabled={loading || !input.trim()}>
            {loading ? <><Spinner /> Analyse…</> : "Corriger →"}
          </button>
        </div>
      </div>
      {result && <div className="result-panel fade-in"><div className="result-tag">Analyse IA</div><div className="result-body">{result}</div></div>}
    </div>
  );
});
 
// ════════════════════════════════════════════════════════════════════════════
// CONVERSATION TAB
// ════════════════════════════════════════════════════════════════════════════
const ConversationTab = memo(({ lang }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
 
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
 
  async function send() {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input };
    const history = [...messages, userMsg];
    setMessages(history); setInput(""); setLoading(true);
    // Keep last 10 messages to avoid slow requests
    const trimmed = history.slice(-10);
    const reply = await callClaude(
      trimmed,
      `Tu es un ami patient parlant ${lang.label}, aidant un débutant. Réponds en ${lang.label} puis traduis en français entre parenthèses. Vocabulaire simple. Pose une courte question à la fin. Corrige gentiment les erreurs. Sois chaleureux et bref.`
    );
    setMessages([...history, { role: "assistant", content: reply }]);
    setLoading(false);
  }
 
  return (
    <div className="tab-content fade-in">
      <SectionHeader icon="💬" title="Conversation" subtitle={`Pratique librement en ${lang.label}`} />
      <div className="chat-container">
        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="chat-welcome">
              <div className="chat-welcome-icon">{lang.flag}</div>
              <p>Commence à parler pour pratiquer !</p>
              <div className="chat-hints">
                <span>Essaie : "Bonjour !"</span>
                <span>Ou : "Je veux pratiquer"</span>
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`msg ${m.role}`}>
              {m.role === "assistant" && <div className="msg-avatar">🤖</div>}
              <div className="msg-bubble">{m.content}</div>
              {m.role === "user" && <div className="msg-avatar">👤</div>}
            </div>
          ))}
          {loading && (
            <div className="msg assistant">
              <div className="msg-avatar">🤖</div>
              <div className="msg-bubble typing-bubble"><span /><span /><span /></div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <div className="chat-input-bar">
          <input className="chat-input" placeholder="Écris ici…" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && !e.shiftKey && send()} />
          <button className="send-btn" onClick={send} disabled={loading || !input.trim()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
});
 
// ════════════════════════════════════════════════════════════════════════════
// FLASHCARDS TAB
// ════════════════════════════════════════════════════════════════════════════
const FlashcardsTab = memo(({ lang }) => {
  const [theme, setTheme] = useState("");
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(new Set());
 
  async function generate() {
    if (!theme.trim()) return;
    setLoading(true); setCards([]); setCurrent(0); setFlipped(false); setKnown(new Set());
    const raw = await callClaude(
      [{ role: "user", content: `Thème: ${theme}` }],
      `Génère 8 flashcards ${lang.label} pour débutant. JSON uniquement sans markdown: {"cards":[{"front":"mot ${lang.label}","back":"traduction","exemple":"phrase exemple"}]}`
    );
    try { setCards(JSON.parse(raw.replace(/```json|```/g,"").trim()).cards || []); } catch {}
    setLoading(false);
  }
 
  function next(markKnown) {
    if (markKnown) setKnown(k => new Set([...k, current]));
    setFlipped(false);
    setTimeout(() => setCurrent(c => Math.min(cards.length - 1, c + 1)), 150);
  }
 
  const card = cards[current];
  const progress = cards.length ? Math.round((known.size / cards.length) * 100) : 0;
 
  return (
    <div className="tab-content fade-in">
      <SectionHeader icon="🃏" title="Flashcards" subtitle="Apprends le vocabulaire par thème" />
      <div className="glass-input-row">
        <input className="glass-input" placeholder="Thème : animaux, nourriture, voyages…" value={theme} onChange={e => setTheme(e.target.value)} onKeyDown={e => e.key === "Enter" && generate()} />
        <button className="primary-btn compact" onClick={generate} disabled={loading || !theme.trim()}>{loading ? <Spinner /> : "Générer"}</button>
      </div>
 
      {cards.length > 0 && (
        <>
          <div className="fc-meta">
            <span>{current + 1} / {cards.length}</span>
            <span className="fc-known">{known.size} connus ✓</span>
          </div>
          <div className={`fc-card ${flipped ? "fc-flipped" : ""}`} onClick={() => setFlipped(f => !f)}>
            <div className="fc-inner">
              <div className="fc-face fc-front">
                <div className="fc-lang-tag">{lang.flag} {lang.label}</div>
                <div className="fc-word">{card?.front}</div>
                <div className="fc-tap-hint">Appuie pour révéler</div>
              </div>
              <div className="fc-face fc-back">
                <div className="fc-translation">{card?.back}</div>
                <div className="fc-example">« {card?.exemple} »</div>
              </div>
            </div>
          </div>
          {flipped && (
            <div className="fc-actions fade-in">
              <button className="fc-btn fc-no" onClick={() => { setFlipped(false); setTimeout(() => setCurrent(c => Math.min(cards.length-1, c+1)), 150); }}>
                🔄 À revoir
              </button>
              <button className="fc-btn fc-yes" onClick={() => next(true)}>
                ✓ Je sais !
              </button>
            </div>
          )}
          {!flipped && current < cards.length - 1 && (
            <div className="fc-nav">
              <button className="ghost-btn" onClick={() => { setFlipped(false); setCurrent(c => Math.max(0, c-1)); }} disabled={current === 0}>←</button>
              <button className="ghost-btn" onClick={() => { setFlipped(false); setCurrent(c => Math.min(cards.length-1, c+1)); }} disabled={current === cards.length-1}>→</button>
            </div>
          )}
          {known.size > 0 && (
            <div className="fc-progress-row">
              <div className="mini-xp"><div className="mini-xp-fill" style={{ width: `${progress}%` }} /></div>
              <span className="xp-label">{progress}% maîtrisé</span>
            </div>
          )}
        </>
      )}
    </div>
  );
});
 
// ════════════════════════════════════════════════════════════════════════════
// QUIZ TAB
// ════════════════════════════════════════════════════════════════════════════
const QuizTab = memo(({ lang }) => {
  const [theme, setTheme] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);
 
  async function generate() {
    if (!theme.trim()) return;
    setLoading(true); setQuestions([]); setAnswers({}); setScore(null);
    const raw = await callClaude(
      [{ role: "user", content: `Thème: ${theme}` }],
      `Génère 5 QCM ${lang.label} niveau débutant. JSON uniquement sans markdown: {"questions":[{"question":"...","options":["a","b","c","d"],"correct":0,"explanation":"..."}]}`
    );
    try { setQuestions(JSON.parse(raw.replace(/```json|```/g,"").trim()).questions || []); } catch {}
    setLoading(false);
  }
 
  const done = score !== null;
  const allAnswered = questions.length > 0 && Object.keys(answers).length === questions.length;
 
  return (
    <div className="tab-content fade-in">
      <SectionHeader icon="📝" title="Quiz" subtitle={`Teste tes connaissances en ${lang.label}`} />
      <div className="glass-input-row">
        <input className="glass-input" placeholder="Thème : nombres, salutations, couleurs…" value={theme} onChange={e => setTheme(e.target.value)} onKeyDown={e => e.key === "Enter" && generate()} />
        <button className="primary-btn compact" onClick={generate} disabled={loading || !theme.trim()}>{loading ? <Spinner /> : "Générer"}</button>
      </div>
 
      {questions.length > 0 && (
        <div className="quiz-stack">
          {questions.map((q, i) => {
            const answered = answers[i] !== undefined;
            const correct = answers[i] === q.correct;
            return (
              <div key={i} className={`quiz-card ${done ? (correct ? "q-correct" : "q-wrong") : ""}`}>
                <div className="q-header">
                  <span className="q-num">Q{i + 1}</span>
                  {done && <span className={`q-badge ${correct ? "badge-correct" : "badge-wrong"}`}>{correct ? "✓ Correct" : "✗ Incorrect"}</span>}
                </div>
                <div className="q-text">{q.question}</div>
                <div className="q-grid">
                  {q.options.map((opt, j) => (
                    <button
                      key={j}
                      className={`q-opt ${answers[i] === j ? "q-selected" : ""} ${done && j === q.correct ? "q-answer" : ""} ${done && answers[i] === j && j !== q.correct ? "q-wrong-ans" : ""}`}
                      onClick={() => !done && setAnswers(a => ({ ...a, [i]: j }))}
                      disabled={done}
                    >
                      <span className="q-opt-letter">{["A","B","C","D"][j]}</span>
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>
                {done && <div className="q-explanation">💡 {q.explanation}</div>}
              </div>
            );
          })}
 
          {!done
            ? <button className="primary-btn" onClick={() => { let s=0; questions.forEach((q,i)=>{ if(answers[i]===q.correct)s++; }); setScore(s); }} disabled={!allAnswered}>
                Valider le quiz ({Object.keys(answers).length}/{questions.length})
              </button>
            : <div className="score-reveal fade-in">
                <div className="score-ring">
                  <div className="score-inner">
                    <span className="score-num">{score}</span>
                    <span className="score-denom">/{questions.length}</span>
                  </div>
                </div>
                <div className="score-msg">{score===questions.length?"🏆 Parfait !":score>=3?"🎉 Très bien !":"💪 Continue !"}</div>
                <button className="ghost-btn" onClick={() => { setQuestions([]); setAnswers({}); setScore(null); setTheme(""); }}>
                  Nouveau quiz
                </button>
              </div>
          }
        </div>
      )}
    </div>
  );
});
 
// ════════════════════════════════════════════════════════════════════════════
// MAIN APP
// ════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [tab, setTab] = useState("parcours");
  const [langIdx, setLangIdx] = useState(0);
  const [progress, setProgress] = useState({});
  const [loaded, setLoaded] = useState(false);
 
  const lang = LANGUAGES[langIdx];
 
  useEffect(() => { loadProgress().then(p => { setProgress(p); setLoaded(true); }); }, []);
 
  const handleProgress = useCallback((p) => { setProgress(p); saveProgress(p); }, []);
 
  if (!loaded) return (
    <div className="boot-screen">
      <div className="boot-logo">🌐</div>
      <div className="boot-spinner"><Spinner /></div>
      <p>Chargement de Lingua Coach…</p>
      <style>{`body{background:#060504;display:flex;align-items:center;justify-content:center;min-height:100vh;}.boot-screen{display:flex;flex-direction:column;align-items:center;gap:16px;color:#c4a85a;font-family:sans-serif;}.boot-logo{font-size:3rem;}.boot-spinner{}.spinner{display:inline-block;width:20px;height:20px;border:2px solid rgba(196,168,90,0.2);border-top-color:#c4a85a;border-radius:50%;animation:spin .7s linear infinite;}@keyframes spin{to{transform:rotate(360deg);}}`}</style>
    </div>
  );
 
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Outfit:wght@300;400;500;600;700&display=swap');
 
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
 
        :root {
          --bg:       #060504;
          --bg1:      #0e0c0a;
          --bg2:      #161411;
          --bg3:      #1e1b17;
          --border:   rgba(255,255,255,0.07);
          --border2:  rgba(255,255,255,0.12);
          --gold:     #c4a85a;
          --gold2:    #e8cc88;
          --gold-glow:rgba(196,168,90,0.15);
          --text:     #f0ead8;
          --text2:    #9c9280;
          --text3:    #5a5248;
          --green:    #6db891;
          --red:      #c47070;
          --r:        14px;
          --r-sm:     9px;
          --lang-color: ${lang.color};
        }
 
        html { scroll-behavior: smooth; }
        body { background: var(--bg); color: var(--text); font-family: 'Outfit', sans-serif; min-height: 100vh; overflow-x: hidden; }
 
        /* ── Scrollbar ── */
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--bg3); border-radius: 999px; }
 
        /* ── Noise overlay ── */
        body::before { content:""; position:fixed; inset:0; background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.03'/%3E%3C/svg%3E"); pointer-events:none; z-index:0; opacity:.4; }
 
        /* ── Layout ── */
        .app { position: relative; z-index: 1; max-width: 680px; margin: 0 auto; padding: 0 16px 100px; }
 
        /* ── Header ── */
        .app-header { padding: 40px 0 32px; text-align: center; position: relative; }
        .app-header::after { content:""; position:absolute; bottom:0; left:50%; transform:translateX(-50%); width:60px; height:1px; background:linear-gradient(90deg,transparent,var(--gold),transparent); }
        .logo-mark { font-size: 2.4rem; margin-bottom: 6px; filter: drop-shadow(0 0 20px var(--gold-glow)); }
        .app-title { font-family: 'Instrument Serif', serif; font-size: 2.6rem; font-weight: 400; letter-spacing: -0.02em; color: var(--text); line-height: 1; }
        .app-title em { font-style: italic; color: var(--gold2); }
        .app-subtitle { color: var(--text3); font-size: 0.85rem; margin-top: 8px; font-weight: 300; letter-spacing: 0.04em; text-transform: uppercase; }
 
        /* ── Lang Selector ── */
        .lang-bar { display: flex; gap: 6px; justify-content: center; padding: 28px 0 20px; flex-wrap: wrap; }
        .lang-pill { padding: 8px 20px; border-radius: 999px; border: 1px solid var(--border2); background: var(--bg1); color: var(--text2); cursor: pointer; font-family: 'Outfit', sans-serif; font-size: 0.88rem; font-weight: 500; transition: all 0.25s; display: flex; align-items: center; gap: 7px; }
        .lang-pill:hover { border-color: var(--gold); color: var(--text); }
        .lang-pill.active { border-color: var(--lang-color); background: color-mix(in srgb, var(--lang-color) 10%, transparent); color: var(--text); box-shadow: 0 0 20px color-mix(in srgb, var(--lang-color) 20%, transparent); }
        .lang-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--lang-color); }
 
        /* ── Tabs ── */
        .tabs-rail { position: sticky; top: 0; z-index: 20; padding: 8px 0 16px; background: linear-gradient(to bottom, var(--bg) 60%, transparent); }
        .tabs-inner { display: flex; gap: 3px; background: var(--bg1); border: 1px solid var(--border); border-radius: 999px; padding: 4px; overflow-x: auto; scrollbar-width: none; }
        .tabs-inner::-webkit-scrollbar { display: none; }
        .tab-pill { flex: 1; min-width: 68px; padding: 7px 8px; border: none; border-radius: 999px; background: transparent; color: var(--text3); cursor: pointer; font-family: 'Outfit', sans-serif; font-size: 0.72rem; font-weight: 500; display: flex; flex-direction: column; align-items: center; gap: 2px; transition: all 0.2s; white-space: nowrap; }
        .tab-pill .t-icon { font-size: 1rem; }
        .tab-pill.active { background: var(--bg3); color: var(--text); }
 
        /* ── Content ── */
        .tab-content { display: flex; flex-direction: column; gap: 16px; padding-top: 4px; }
        .fade-in { animation: fadeIn 0.25s ease; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
 
        /* ── Section Header ── */
        .section-header { display: flex; align-items: center; gap: 14px; padding: 4px 0; }
        .section-icon-wrap { width: 44px; height: 44px; border-radius: 12px; background: var(--bg2); border: 1px solid var(--border2); display: flex; align-items: center; justify-content: center; font-size: 1.3rem; flex-shrink: 0; }
        .section-title { font-family: 'Instrument Serif', serif; font-size: 1.45rem; font-weight: 400; color: var(--text); }
        .section-sub { color: var(--text3); font-size: 0.82rem; margin-top: 2px; }
 
        /* ── XP Bar ── */
        .xp-bar-wrap { display: flex; align-items: center; gap: 10px; }
        .xp-bar-track { flex: 1; height: 4px; background: var(--bg3); border-radius: 999px; overflow: hidden; }
        .xp-bar-fill { height: 100%; background: linear-gradient(90deg, var(--gold), var(--gold2)); border-radius: 999px; transition: width 0.6s cubic-bezier(.4,0,.2,1); box-shadow: 0 0 8px var(--gold-glow); }
        .xp-label { font-size: 0.75rem; color: var(--gold); font-weight: 600; min-width: 32px; text-align: right; }
 
        /* ── Module List ── */
        .module-list { display: flex; flex-direction: column; gap: 6px; }
        .module-row { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: var(--bg1); border: 1px solid var(--border); border-radius: var(--r); cursor: pointer; transition: all 0.2s; text-align: left; width: 100%; }
        .module-row:hover:not(:disabled) { background: var(--bg2); border-color: var(--border2); transform: translateX(2px); }
        .module-row.mod-done { border-color: rgba(109,184,145,0.3); opacity: 0.75; }
        .module-row.mod-locked { opacity: 0.3; cursor: not-allowed; }
        .mod-badge { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 700; flex-shrink: 0; }
        .badge-open { background: var(--bg3); border: 1px solid var(--border2); color: var(--text2); }
        .badge-done { background: rgba(109,184,145,0.15); border: 1px solid rgba(109,184,145,0.4); color: var(--green); }
        .badge-locked { background: var(--bg2); border: 1px solid var(--border); color: var(--text3); }
        .mod-num { font-size: 0.78rem; }
        .mod-info { flex: 1; display: flex; align-items: center; gap: 10px; }
        .mod-icon { font-size: 1.1rem; flex-shrink: 0; }
        .mod-title { font-size: 0.9rem; font-weight: 600; color: var(--text); }
        .mod-desc { font-size: 0.77rem; color: var(--text3); margin-top: 1px; }
        .mod-arrow { color: var(--text3); font-size: 1.2rem; }
 
        /* ── Lesson ── */
        .lesson-card { background: var(--bg1); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; }
        .lesson-card-header { display: flex; align-items: center; gap: 10px; padding: 18px 20px; border-bottom: 1px solid var(--border); background: var(--bg2); }
        .lesson-mod-icon { font-size: 1.4rem; }
        .lesson-mod-title { font-family: 'Instrument Serif', serif; font-size: 1.2rem; color: var(--text); }
        .lesson-body { padding: 20px; line-height: 1.85; font-size: 0.9rem; color: var(--text); white-space: pre-wrap; max-height: 460px; overflow-y: auto; }
        .loading-state { display: flex; align-items: center; gap: 10px; color: var(--text3); font-size: 0.88rem; padding: 24px 20px; }
 
        /* ── Prononciation ── */
        .pronon-stage { background: var(--bg1); border: 1px solid var(--border); border-radius: var(--r); padding: 28px 24px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
        .pronon-phrase-big { font-family: 'Instrument Serif', serif; font-size: 2rem; font-weight: 400; color: var(--text); line-height: 1.2; }
        .pronon-phonetic { color: var(--gold); font-size: 0.9rem; letter-spacing: 0.02em; }
        .pronon-translation { color: var(--text3); font-size: 0.88rem; }
        .pronon-btns { display: flex; gap: 10px; }
        .pronon-btn { display: flex; align-items: center; gap: 8px; padding: 10px 22px; border-radius: 999px; border: 1px solid var(--border2); background: var(--bg2); color: var(--text); font-family: 'Outfit', sans-serif; font-size: 0.88rem; font-weight: 500; cursor: pointer; transition: all 0.2s; }
        .pronon-btn.listen:hover, .pronon-btn.listen.active { border-color: var(--gold); color: var(--gold); background: var(--gold-glow); }
        .pronon-btn.repeat { border-color: rgba(196,112,112,0.4); color: var(--red); }
        .pronon-btn.repeat:hover, .pronon-btn.repeat.pulsing { background: rgba(196,112,112,0.1); }
        .btn-icon { font-size: 1rem; }
        .rec-wave { display: flex; align-items: center; gap: 6px; color: var(--red); font-size: 0.82rem; }
        .wave-bar { width: 3px; background: var(--red); border-radius: 999px; animation: wave 0.8s ease-in-out infinite alternate; }
        .wave-bar:nth-child(1){height:6px;} .wave-bar:nth-child(2){height:14px;} .wave-bar:nth-child(3){height:20px;} .wave-bar:nth-child(4){height:14px;} .wave-bar:nth-child(5){height:6px;}
        @keyframes wave { to { transform: scaleY(2.5); } }
        .transcript-pill { background: var(--bg2); border: 1px solid var(--border2); border-radius: 999px; padding: 8px 18px; font-size: 0.88rem; color: var(--text); display: flex; gap: 8px; align-items: center; }
        .transcript-icon { font-size: 1rem; }
 
        /* ── Write Zone ── */
        .write-zone { background: var(--bg1); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; transition: border-color 0.2s; }
        .write-zone:focus-within { border-color: var(--border2); }
        .write-area { width: 100%; padding: 16px; background: transparent; border: none; color: var(--text); font-family: 'Outfit', sans-serif; font-size: 0.92rem; resize: none; outline: none; line-height: 1.7; }
        .write-area::placeholder { color: var(--text3); }
        .write-footer { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-top: 1px solid var(--border); background: var(--bg2); }
        .char-count { font-size: 0.75rem; color: var(--text3); }
 
        /* ── Result Panel ── */
        .result-panel { background: var(--bg1); border: 1px solid var(--border); border-left: 2px solid var(--gold); border-radius: var(--r); padding: 16px 18px; }
        .result-tag { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--gold); font-weight: 600; margin-bottom: 10px; }
        .result-body { color: var(--text); line-height: 1.8; font-size: 0.9rem; white-space: pre-wrap; }
 
        /* ── Chat ── */
        .chat-container { background: var(--bg1); border: 1px solid var(--border); border-radius: var(--r); overflow: hidden; display: flex; flex-direction: column; }
        .chat-messages { padding: 16px; min-height: 280px; max-height: 360px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
        .chat-welcome { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; flex: 1; min-height: 200px; }
        .chat-welcome-icon { font-size: 2.5rem; }
        .chat-welcome p { color: var(--text2); font-size: 0.9rem; }
        .chat-hints { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
        .chat-hints span { padding: 4px 12px; background: var(--bg2); border: 1px solid var(--border); border-radius: 999px; font-size: 0.78rem; color: var(--text3); }
        .msg { display: flex; align-items: flex-end; gap: 8px; }
        .msg.user { flex-direction: row-reverse; }
        .msg-avatar { width: 28px; height: 28px; border-radius: 50%; background: var(--bg2); border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 0.85rem; flex-shrink: 0; }
        .msg-bubble { padding: 10px 14px; border-radius: 14px; font-size: 0.88rem; line-height: 1.65; max-width: 78%; }
        .msg.user .msg-bubble { background: var(--gold); color: #1a1000; font-weight: 500; border-radius: 14px 14px 4px 14px; }
        .msg.assistant .msg-bubble { background: var(--bg2); border: 1px solid var(--border); border-radius: 14px 14px 14px 4px; }
        .typing-bubble { display: flex !important; gap: 4px; align-items: center; padding: 14px 16px !important; }
        .typing-bubble span { width: 6px; height: 6px; background: var(--text3); border-radius: 50%; animation: bounce 1.2s ease infinite; }
        .typing-bubble span:nth-child(2){animation-delay:.2s} .typing-bubble span:nth-child(3){animation-delay:.4s}
        @keyframes bounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-5px)} }
        .chat-input-bar { display: flex; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--border); background: var(--bg2); }
        .chat-input { flex: 1; padding: 9px 14px; background: var(--bg3); border: 1px solid var(--border); border-radius: 999px; color: var(--text); font-family: 'Outfit', sans-serif; font-size: 0.88rem; outline: none; transition: border-color 0.2s; }
        .chat-input:focus { border-color: var(--border2); }
        .chat-input::placeholder { color: var(--text3); }
        .send-btn { width: 38px; height: 38px; border-radius: 50%; background: var(--gold); border: none; color: #1a1000; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s; flex-shrink: 0; }
        .send-btn:hover:not(:disabled) { background: var(--gold2); }
        .send-btn:disabled { opacity: 0.4; }
 
        /* ── Flashcards ── */
        .fc-meta { display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text3); padding: 0 2px; }
        .fc-known { color: var(--green); }
        .fc-card { width: 100%; height: 220px; perspective: 1200px; cursor: pointer; user-select: none; }
        .fc-inner { position: relative; width: 100%; height: 100%; transition: transform 0.5s cubic-bezier(.4,0,.2,1); transform-style: preserve-3d; }
        .fc-flipped .fc-inner { transform: rotateY(180deg); }
        .fc-face { position: absolute; width: 100%; height: 100%; backface-visibility: hidden; border-radius: var(--r); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 24px; border: 1px solid var(--border); }
        .fc-front { background: var(--bg1); }
        .fc-back { background: var(--bg2); border-color: var(--gold); transform: rotateY(180deg); }
        .fc-lang-tag { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--text3); }
        .fc-word { font-family: 'Instrument Serif', serif; font-size: 2.2rem; font-weight: 400; color: var(--text); text-align: center; }
        .fc-tap-hint { font-size: 0.72rem; color: var(--text3); margin-top: 6px; }
        .fc-translation { font-family: 'Instrument Serif', serif; font-size: 1.9rem; font-weight: 400; color: var(--gold2); text-align: center; }
        .fc-example { font-size: 0.82rem; color: var(--text2); font-style: italic; text-align: center; line-height: 1.5; }
        .fc-actions { display: flex; gap: 10px; }
        .fc-btn { flex: 1; padding: 11px; border-radius: var(--r); border: 1px solid; font-family: 'Outfit', sans-serif; font-size: 0.88rem; font-weight: 600; cursor: pointer; transition: all 0.2s; }
        .fc-no { background: rgba(196,112,112,0.08); border-color: rgba(196,112,112,0.3); color: var(--red); }
        .fc-no:hover { background: rgba(196,112,112,0.15); }
        .fc-yes { background: rgba(109,184,145,0.08); border-color: rgba(109,184,145,0.3); color: var(--green); }
        .fc-yes:hover { background: rgba(109,184,145,0.15); }
        .fc-nav { display: flex; gap: 10px; justify-content: center; }
        .fc-progress-row { display: flex; align-items: center; gap: 10px; }
        .mini-xp { flex: 1; height: 3px; background: var(--bg3); border-radius: 999px; overflow: hidden; }
        .mini-xp-fill { height: 100%; background: linear-gradient(90deg, var(--green), #9edbbe); border-radius: 999px; transition: width 0.5s; }
 
        /* ── Quiz ── */
        .quiz-stack { display: flex; flex-direction: column; gap: 10px; }
        .quiz-card { background: var(--bg1); border: 1px solid var(--border); border-radius: var(--r); padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; transition: border-color 0.3s; }
        .quiz-card.q-correct { border-color: rgba(109,184,145,0.4); }
        .quiz-card.q-wrong { border-color: rgba(196,112,112,0.3); }
        .q-header { display: flex; align-items: center; justify-content: space-between; }
        .q-num { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text3); }
        .q-badge { font-size: 0.72rem; font-weight: 600; padding: 2px 10px; border-radius: 999px; }
        .badge-correct { background: rgba(109,184,145,0.1); color: var(--green); }
        .badge-wrong { background: rgba(196,112,112,0.1); color: var(--red); }
        .q-text { font-size: 0.92rem; color: var(--text); font-weight: 500; line-height: 1.5; }
        .q-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .q-opt { display: flex; align-items: center; gap: 8px; padding: 9px 12px; background: var(--bg2); border: 1px solid var(--border); border-radius: var(--r-sm); color: var(--text2); cursor: pointer; font-family: 'Outfit', sans-serif; font-size: 0.84rem; text-align: left; transition: all 0.2s; }
        .q-opt:hover:not(:disabled) { border-color: var(--border2); color: var(--text); }
        .q-opt.q-selected { border-color: var(--gold); color: var(--text); background: var(--gold-glow); }
        .q-opt.q-answer { border-color: rgba(109,184,145,0.6) !important; color: var(--green) !important; background: rgba(109,184,145,0.08) !important; }
        .q-opt.q-wrong-ans { border-color: rgba(196,112,112,0.4) !important; background: rgba(196,112,112,0.05) !important; }
        .q-opt-letter { font-size: 0.7rem; font-weight: 700; color: var(--text3); flex-shrink: 0; }
        .q-explanation { font-size: 0.82rem; color: var(--text3); line-height: 1.55; padding-top: 2px; }
        .score-reveal { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 28px; background: var(--bg1); border: 1px solid var(--border); border-radius: var(--r); }
        .score-ring { width: 90px; height: 90px; border-radius: 50%; border: 3px solid var(--gold); display: flex; align-items: center; justify-content: center; box-shadow: 0 0 30px var(--gold-glow); }
        .score-inner { display: flex; align-items: baseline; gap: 2px; }
        .score-num { font-family: 'Instrument Serif', serif; font-size: 2.2rem; color: var(--gold); }
        .score-denom { font-size: 0.9rem; color: var(--text3); }
        .score-msg { font-size: 1rem; font-weight: 600; color: var(--text); }
 
        /* ── Buttons ── */
        .primary-btn { padding: 11px 26px; background: var(--gold); color: #1a1000; border: none; border-radius: 999px; font-family: 'Outfit', sans-serif; font-size: 0.88rem; font-weight: 600; cursor: pointer; transition: all 0.2s; display: inline-flex; align-items: center; justify-content: center; gap: 8px; align-self: flex-start; }
        .primary-btn:hover:not(:disabled) { background: var(--gold2); transform: translateY(-1px); box-shadow: 0 4px 20px var(--gold-glow); }
        .primary-btn:disabled { opacity: 0.4; cursor: not-allowed; transform: none; box-shadow: none; }
        .primary-btn.compact { padding: 9px 18px; font-size: 0.82rem; align-self: auto; flex-shrink: 0; }
        .ghost-btn { padding: 8px 18px; background: transparent; border: 1px solid var(--border2); border-radius: 999px; color: var(--text2); font-family: 'Outfit', sans-serif; font-size: 0.82rem; cursor: pointer; transition: all 0.2s; align-self: flex-start; }
        .ghost-btn:hover:not(:disabled) { border-color: var(--gold); color: var(--gold); }
        .ghost-btn:disabled { opacity: 0.3; cursor: not-allowed; }
 
        /* ── Inputs ── */
        .glass-input-row { display: flex; gap: 8px; align-items: center; }
        .glass-input { flex: 1; padding: 10px 16px; background: var(--bg1); border: 1px solid var(--border); border-radius: 999px; color: var(--text); font-family: 'Outfit', sans-serif; font-size: 0.88rem; outline: none; transition: border-color 0.2s; }
        .glass-input:focus { border-color: var(--border2); }
        .glass-input::placeholder { color: var(--text3); }
 
        /* ── Spinner ── */
        .spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgba(26,16,0,0.25); border-top-color: #1a1000; border-radius: 50%; animation: spin 0.6s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
 
        /* ── Mobile ── */
        @media (max-width: 480px) {
          .app-title { font-size: 2rem; }
          .q-grid { grid-template-columns: 1fr; }
          .pronon-phrase-big { font-size: 1.5rem; }
          .fc-word { font-size: 1.7rem; }
          .tab-pill { min-width: 58px; font-size: 0.68rem; }
        }
      `}</style>
 
      <div className="app">
        <header className="app-header">
          <div className="logo-mark">🌐</div>
          <h1 className="app-title">Lingua <em>Coach</em></h1>
          <p className="app-subtitle">Ton école de langues personnelle</p>
        </header>
 
        <div className="lang-bar">
          {LANGUAGES.map((l, i) => (
            <button key={l.id} className={`lang-pill ${langIdx === i ? "active" : ""}`} onClick={() => setLangIdx(i)}
              style={langIdx === i ? { "--lang-color": l.color } : {}}>
              {langIdx === i && <span className="lang-dot" style={{ background: l.color }} />}
              {l.flag} {l.label}
            </button>
          ))}
        </div>
 
        <div className="tabs-rail">
          <div className="tabs-inner">
            {TABS.map(t => (
              <button key={t.id} className={`tab-pill ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
                <span className="t-icon">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>
 
        {tab === "parcours"      && <ParcourTab       lang={lang} progress={progress} onProgress={handleProgress} />}
        {tab === "prononciation" && <PrononciationTab  lang={lang} />}
        {tab === "correction"    && <CorrectionTab     lang={lang} />}
        {tab === "conversation"  && <ConversationTab   lang={lang} />}
        {tab === "flashcards"    && <FlashcardsTab     lang={lang} />}
        {tab === "quiz"          && <QuizTab           lang={lang} />}
      </div>
    </>
  );
}