// ════════════════════════════════════════════════════════════════════════
//  DELFOS MOBILE — Kinetic Digital Oracle
// ════════════════════════════════════════════════════════════════════════
//  A single-file React Native (Expo/Snack) app implementing:
//    1. Wikipedia API integration (REST API — random article)
//    2. Accelerometer shake detection (chaos → brake state machine)
//    3. Firebase Authentication (email/password)
//    4. Tab + Stack navigation
// ════════════════════════════════════════════════════════════════════════

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Animated,
  Dimensions,
  Platform,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
} from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Accelerometer } from 'expo-sensors';
// Firebase Auth via REST API (SDK not compatible with Snack bundler)

// ════════════════════════════════════════════════════════════════════════
//  FIREBASE AUTH — REST API (identitytoolkit.googleapis.com)
// ════════════════════════════════════════════════════════════════════════
// NOTE: Firebase web API keys are designed to be public (client-side).
// Security is enforced via Firebase Security Rules, not key secrecy.
// See: https://firebase.google.com/docs/projects/api-keys
const FB_KEY = 'AIzaSyAyB1LJIc8JNv2l_Wmi87EHhSA5k5i8ybA';
const AUTH_EP = 'https://identitytoolkit.googleapis.com/v1/accounts';

type AuthUser = { email: string; uid: string; token: string };

async function firebaseSignUp(email: string, password: string): Promise<AuthUser> {
  const res = await fetch(`${AUTH_EP}:signUp?key=${FB_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const d = await res.json();
  if (d.error) throw d.error;
  return { email: d.email, uid: d.localId, token: d.idToken };
}

async function firebaseSignIn(email: string, password: string): Promise<AuthUser> {
  const res = await fetch(`${AUTH_EP}:signInWithPassword?key=${FB_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const d = await res.json();
  if (d.error) throw d.error;
  return { email: d.email, uid: d.localId, token: d.idToken };
}

// ════════════════════════════════════════════════════════════════════════
//  TYPES & CONSTANTS
// ════════════════════════════════════════════════════════════════════════
type XYZ = { x: number; y: number; z: number };
type OraclePhase = 'IDLE' | 'CHAOS' | 'LOADING';

const { width: SW } = Dimensions.get('window');

const C = {
  bg: '#000000',
  card: '#0A0A0A',
  cardBorder: '#1A1A1A',
  accent: '#C9A84C',
  accentDim: '#8B7532',
  text: '#EDEDED',
  textDim: '#888888',
  textMuted: '#444444',
  danger: '#8B0000',
  chaos: '#2D0808',
  success: '#1A4D2E',
};

// Accelerometer thresholds (expo-sensors reports in G-force)
const CHAOS_THRESH = 1.8;   // magnitude to trigger chaos
const CHAOS_TICKS = 3;     // consecutive ticks needed  (≈300 ms)
const BRAKE_LO = 0.75;  // brake band low
const BRAKE_HI = 1.35;  // brake band high
const BRAKE_TICKS = 5;     // consecutive ticks needed  (≈500 ms)
const SENSOR_MS = 100;   // polling interval

const GLITCH = '!@#$%^&*Δ∑Ψ♦◊†‡×÷αβγδεζηθ';
const USER_AGENT = 'DelfosMobile/1.0 (tobias@student.dev) Expo/54';

const FALLBACKS = [
  {
    title: 'Nihilism', description: 'Philosophical current',
    extract: 'Nihilism is the philosophical viewpoint that suggests the denial or lack of belief towards the reputedly meaningful aspects of life. It argues that life is without objective meaning, purpose, or intrinsic value.'
  },
  {
    title: 'Pareidolia', description: 'Psychological phenomenon',
    extract: 'Pareidolia is the tendency for perception to impose a meaningful interpretation on a nebulous stimulus, usually visual, so that one detects an object, pattern, or meaning where there is none — such as seeing faces in clouds.'
  },
  {
    title: 'Entropy', description: 'Thermodynamic concept',
    extract: 'Entropy is a scientific concept that is most commonly associated with a state of disorder, randomness, or uncertainty. In thermodynamics, it measures the number of possible arrangements the atoms in a system can have.'
  },
  {
    title: 'Apophenia', description: 'Cognitive bias',
    extract: 'Apophenia is the tendency to perceive meaningful connections between unrelated things. It is the experience of seeing patterns or connections in random or meaningless data.'
  },
  {
    title: 'Solipsism', description: 'Philosophical position',
    extract: 'Solipsism is the philosophical idea that only one\'s mind is sure to exist. As an epistemological position, solipsism holds that knowledge of anything outside one\'s own mind is unsure.'
  },
  {
    title: 'Thalassophobia', description: 'Specific phobia',
    extract: 'Thalassophobia is an intense and persistent fear of the sea or of deep, dark bodies of water. Those who suffer from it feel terror at the unknown lurking beneath the surface.'
  },
  {
    title: 'Saudade', description: 'Emotional state',
    extract: 'Saudade is a deep emotional state of melancholic longing for something or someone that one loved and then lost. It is considered a deep cultural trait of Portuguese-speaking peoples.'
  },
  {
    title: 'Icarus', description: 'Mythological figure',
    extract: 'In Greek mythology, Icarus attempted to escape Crete by flying with wings his father Daedalus fashioned from feathers and wax. He ignored his father\'s warning not to fly too close to the sun.'
  },
  {
    title: 'Ouroboros', description: 'Ancient symbol',
    extract: 'The ouroboros is an ancient symbol depicting a serpent eating its own tail, representing the cyclical nature of things, eternal return, and infinite regeneration.'
  },
  {
    title: 'Memento mori', description: 'Latin phrase',
    extract: 'Memento mori is a Latin phrase meaning "remember that you will die." It is an artistic and philosophical reminder of the inevitability of death and the fleeting nature of life.'
  },
];

// ════════════════════════════════════════════════════════════════════════
//  WIKIPEDIA API — RANDOM ARTICLE (ENTROPY)
// ════════════════════════════════════════════════════════════════════════

const API_HEADERS: any = Platform.OS !== 'web'
  ? { 'User-Agent': USER_AGENT }
  : {};

type ArticleResult = {
  type: string;
  title: string;
  description: string;
  extract: string;
  thumbnail?: { source: string; width: number; height: number };
};

/** Fetch a completely random article from English Wikipedia */
async function fetchRandomArticle(signal?: AbortSignal): Promise<ArticleResult> {
  const url = 'https://en.wikipedia.org/api/rest_v1/page/random/summary';
  const res = await fetch(url, { headers: API_HEADERS, signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const json = await res.json();
  return {
    type: json.type || 'standard',
    title: json.title || '???',
    description: json.description || '',
    extract: json.extract || 'The oracle is silent on this mystery.',
    thumbnail: json.thumbnail,
  };
}

/** Fetch oracle — entropy mode (random article with type validation) */
async function fetchOracle(signal?: AbortSignal): Promise<ArticleResult> {
  try {
    let tries = 0;
    while (tries < 5) {
      const sum = await fetchRandomArticle(signal);
      if (sum.type === 'standard' || tries >= 4) return sum;
      tries++;
    }
    throw new Error('No valid random article');
  } catch (err: any) {
    if (err.name === 'AbortError') throw err;
    console.log('API fallback:', err.message);
    const fb = FALLBACKS[Math.floor(Math.random() * FALLBACKS.length)];
    return { ...fb, extract: `${fb.extract}\n\n[Debug: API failed — ${err.message}]` };
  }
}

// ════════════════════════════════════════════════════════════════════════
//  UTILITIES
// ════════════════════════════════════════════════════════════════════════
function scramble(text: string): string {
  return text
    .split('')
    .map((c) =>
      c === ' '
        ? ' '
        : Math.random() > 0.25
          ? GLITCH[Math.floor(Math.random() * GLITCH.length)]
          : c,
    )
    .join('');
}

function firebaseError(e: any): string {
  const m = e?.message || '';
  if (m.includes('EMAIL_NOT_FOUND')) return 'User not found.';
  if (m.includes('INVALID_PASSWORD')) return 'Incorrect password.';
  if (m.includes('EMAIL_EXISTS')) return 'This email is already registered.';
  if (m.includes('WEAK_PASSWORD')) return 'Password too weak (min. 6 characters).';
  if (m.includes('INVALID_EMAIL')) return 'Invalid email.';
  if (m.includes('TOO_MANY_ATTEMPTS')) return 'Too many attempts. Please wait.';
  if (m.includes('INVALID_LOGIN_CREDENTIALS')) return 'Invalid credentials.';
  return m || 'Unknown error.';
}

// ════════════════════════════════════════════════════════════════════════
//  NAVIGATOR INSTANCES
// ════════════════════════════════════════════════════════════════════════
const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// ════════════════════════════════════════════════════════════════════════
//  SHARED COMPONENTS
// ════════════════════════════════════════════════════════════════════════
const BALL_AREA = Math.min(SW - 64, 260);
const BALL_SZ = 26;

function TiltBall({ accel }: { accel: XYZ }) {
  const ax = useRef(new Animated.Value(BALL_AREA / 2 - BALL_SZ / 2)).current;
  const ay = useRef(new Animated.Value(BALL_AREA / 2 - BALL_SZ / 2)).current;
  const px = useRef(BALL_AREA / 2 - BALL_SZ / 2);
  const py = useRef(BALL_AREA / 2 - BALL_SZ / 2);

  useEffect(() => {
    const MX = BALL_AREA - BALL_SZ;
    px.current = Math.max(0, Math.min(MX, px.current - accel.x * 28));
    py.current = Math.max(0, Math.min(MX, py.current + accel.y * 28));
    Animated.spring(ax, { toValue: px.current, useNativeDriver: false, speed: 50, bounciness: 4 }).start();
    Animated.spring(ay, { toValue: py.current, useNativeDriver: false, speed: 50, bounciness: 4 }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accel]);

  const intensity = Math.min(1, Math.sqrt(accel.x ** 2 + accel.y ** 2) / 1.5);
  const r = Math.round(201 * intensity + 60 * (1 - intensity));
  const g = Math.round(168 * intensity + 60 * (1 - intensity));
  const b = Math.round(76 * intensity + 60 * (1 - intensity));

  return (
    <View style={[s.ballArea, { width: BALL_AREA, height: BALL_AREA }]}>
      <View style={s.crossH} />
      <View style={s.crossV} />
      <Animated.View
        style={[
          s.ball,
          { left: ax, top: ay, backgroundColor: `rgb(${r},${g},${b})` },
        ]}
      />
    </View>
  );
}

function SensorRow({ title, data, color }: { title: string; data: XYZ; color: string }) {
  return (
    <View style={s.card}>
      <Text style={[s.sensorTitle, { color }]}>{title}</Text>
      <View style={s.pillRow}>
        {(['x', 'y', 'z'] as const).map((k) => (
          <View key={k} style={[s.pill, { borderColor: color + '40' }]}>
            <Text style={[s.pillKey, { color }]}>{k.toUpperCase()}</Text>
            <Text style={s.pillVal}>{data[k].toFixed(3)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════
//  SCREEN 1 — HOME (single entropy mode)
// ════════════════════════════════════════════════════════════════════════
function HomeScreen({ navigation }: any) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        delay: 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        delay: 200,
        useNativeDriver: true,
      }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigateToQuery = () => {
    navigation.navigate('Query');
  };

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={[s.scroll, { justifyContent: 'center', minHeight: '100%' }]}>
        {/* Header */}
        <View style={s.homeHeader}>
          <Text style={s.logoIcon}>◆</Text>
          <Text style={s.logo}>DELFOS</Text>
          <Text style={s.sub}>Kinetic Digital Oracle</Text>
          <View style={s.divider} />
        </View>

        {/* Entropy button */}
        <Animated.View style={{
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}>
          <TouchableOpacity
            style={s.heroCard}
            activeOpacity={0.7}
            onPress={navigateToQuery}
          >
            <Text style={s.heroIcon}>◆</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.heroLabel}>Entropy</Text>
              <Text style={s.heroDesc}>A Question to the Universe</Text>
              <Text style={s.heroSub}>Absolute randomness</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color={C.accentDim} />
          </TouchableOpacity>
        </Animated.View>

        {/* Hint */}
        <Text style={[s.hint, { marginTop: 28 }]}>
          Shake the device to consult the oracle.{'\n'}
          A random article will be your answer.
        </Text>
      </ScrollView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════
//  SCREEN 2 — THE QUERY (shake detection + chaos visuals)
// ════════════════════════════════════════════════════════════════════════
function QueryScreen({ navigation }: any) {
  // State
  const [question, setQuestion] = useState('');
  const [phase, setPhase] = useState<OraclePhase>('IDLE');
  const [glitchText, setGlitchText] = useState('');

  // Refs for sensor callback (avoid stale closures)
  const phaseRef = useRef<OraclePhase>('IDLE');
  const questionRef = useRef('');
  const chaosCount = useRef(0);
  const brakeCount = useRef(0);
  const braking = useRef(false);
  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  // Chaos animation
  const chaosAnim = useRef(new Animated.Value(0)).current;

  // Keep refs in sync
  const updatePhase = (p: OraclePhase) => { phaseRef.current = p; setPhase(p); };
  useEffect(() => { questionRef.current = question; }, [question]);
  useEffect(() => { return () => { mountedRef.current = false; abortRef.current?.abort(); }; }, []);

  // ── Chaos visuals ──
  useEffect(() => {
    if (phase !== 'CHAOS') { chaosAnim.setValue(0); return; }
    Keyboard.dismiss();
    const iv = setInterval(() => setGlitchText(scramble(questionRef.current)), 60);
    Animated.loop(
      Animated.sequence([
        Animated.timing(chaosAnim, { toValue: 0.55, duration: 80, useNativeDriver: true }),
        Animated.timing(chaosAnim, { toValue: 0.10, duration: 80, useNativeDriver: true }),
      ]),
    ).start();
    return () => { clearInterval(iv); chaosAnim.stopAnimation(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // ── Accelerometer subscription ──
  useEffect(() => {
    Accelerometer.setUpdateInterval(SENSOR_MS);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const mag = Math.sqrt(x * x + y * y + z * z);

      if (phaseRef.current === 'IDLE' && questionRef.current.length > 0) {
        if (mag > CHAOS_THRESH) {
          chaosCount.current++;
          if (chaosCount.current >= CHAOS_TICKS) {
            updatePhase('CHAOS');
            chaosCount.current = 0;
            brakeCount.current = 0;
          }
        } else {
          chaosCount.current = 0;
        }
      } else if (phaseRef.current === 'CHAOS') {
        if (mag >= BRAKE_LO && mag <= BRAKE_HI) {
          brakeCount.current++;
          if (brakeCount.current >= BRAKE_TICKS && !braking.current) {
            braking.current = true;
            updatePhase('LOADING');
            triggerOracle();
          }
        } else {
          brakeCount.current = 0;
        }
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── API trigger ──
  const triggerOracle = async () => {
    abortRef.current = new AbortController();
    try {
      const result = await fetchOracle(abortRef.current.signal);
      if (!mountedRef.current) return;
      navigation.navigate('Revelation', { ...result, question: questionRef.current });
    } catch (e: any) {
      if (e.name === 'AbortError' || !mountedRef.current) return;
      const fb = FALLBACKS[Math.floor(Math.random() * FALLBACKS.length)];
      navigation.navigate('Revelation', { ...fb, question: questionRef.current });
    }
    if (mountedRef.current) {
      updatePhase('IDLE');
      braking.current = false;
      chaosCount.current = 0;
      brakeCount.current = 0;
    }
  };

  // ── Simulate shake (for web testing) ──
  const simulateShake = () => {
    if (question.length === 0) return;
    updatePhase('CHAOS');
    setTimeout(() => {
      if (!mountedRef.current) return;
      updatePhase('LOADING');
      triggerOracle();
    }, 2200);
  };

  // ── Render ──
  const showInput = phase === 'IDLE';

  return (
    <View style={s.root}>
      {/* Chaos red overlay */}
      {phase === 'CHAOS' && (
        <Animated.View style={[s.chaosOverlay, { opacity: chaosAnim }]} />
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.scroll, { justifyContent: 'center', minHeight: '100%' }]}
          keyboardShouldPersistTaps="handled">

          {/* Domain badge */}
          <View style={s.badge}><Text style={s.badgeText}>Entropy</Text></View>

          {/* IDLE — question input */}
          {showInput && (
            <>
              <Text style={[s.heading, { marginBottom: 24 }]}>What is your query?</Text>
              <TextInput
                style={s.queryInput}
                placeholder="Type your question to the oracle…"
                placeholderTextColor={C.textMuted}
                value={question}
                onChangeText={setQuestion}
                multiline
                maxLength={200}
              />
              {question.length > 0 && (
                <Text style={s.queryHint}>
                  Hold the device firmly and shake it.
                </Text>
              )}
              {/* Web fallback button */}
              {Platform.OS === 'web' && question.length > 0 && (
                <TouchableOpacity style={s.simBtn} onPress={simulateShake} activeOpacity={0.7}>
                  <Ionicons name="flash-outline" size={18} color={C.bg} />
                  <Text style={s.btnPrimaryText}>Simulate Shake</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {/* CHAOS — glitch text */}
          {phase === 'CHAOS' && (
            <View style={s.centered}>
              <Text style={s.chaosGlitch}>{glitchText || scramble(question)}</Text>
              <Text style={s.italic}>The oracle is searching…</Text>
            </View>
          )}

          {/* LOADING */}
          {phase === 'LOADING' && (
            <View style={s.centered}>
              <ActivityIndicator size="large" color={C.accent} />
              <Text style={[s.italic, { marginTop: 16 }]}>Consulting the archives…</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════
//  SCREEN 3 — THE REVELATION
// ════════════════════════════════════════════════════════════════════════
function RevelationScreen({ route, navigation }: any) {
  const { title, description, extract, thumbnail, question } = route.params;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 1, duration: 1200, useNativeDriver: true }).start();
    }, 350); // 350 ms blackout
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAgain = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  return (
    <View style={s.root}>
      <Animated.View style={{ flex: 1, opacity: fade }}>
        <ScrollView contentContainerStyle={[s.scroll, { paddingTop: 60 }]}
          showsVerticalScrollIndicator={false}>

          {/* Thumbnail */}
          {thumbnail && thumbnail.source ? (
            <Image
              source={{
                uri: thumbnail.source,
                ...(Platform.OS !== 'web' ? { headers: { 'User-Agent': 'DelfosMobile/1.0 (tobias@student.dev) Expo/54' } } : {})
              }}
              style={[
                s.revelImg,
                thumbnail.width && thumbnail.height
                  ? { height: undefined, aspectRatio: thumbnail.width / thumbnail.height }
                  : { height: 300 }
              ]}
              contentFit="contain"
            />
          ) : null}

          {/* Title */}
          <Text style={s.revelTitle}>{title}</Text>

          {/* Description */}
          {description ? <Text style={s.revelDesc}>{description}</Text> : null}

          <View style={s.divider} />

          {/* Extract (the oracle's answer) */}
          <Text style={s.revelExtract}>{extract}</Text>

          <View style={[s.divider, { marginTop: 32 }]} />

          {/* User's original question */}
          <Text style={s.revelMeta}>Your query was:</Text>
          <Text style={s.revelMetaText}>"{question}"</Text>

          {/* Consult again */}
          <TouchableOpacity style={s.againBtn} onPress={handleAgain} activeOpacity={0.7}>
            <Text style={s.btnOutlineText}>Consult Again</Text>
          </TouchableOpacity>

          <View style={{ height: 60 }} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════
//  SENSORS SCREEN — ACCELEROMETER ONLY
// ════════════════════════════════════════════════════════════════════════
function SensorsScreen() {
  const [accel, setAccel] = useState<XYZ>({ x: 0, y: 0, z: 0 });
  const [active, setActive] = useState(true);

  useEffect(() => {
    if (!active) return;
    Accelerometer.setUpdateInterval(50);
    const sA = Accelerometer.addListener(setAccel);
    return () => { sA.remove(); };
  }, [active]);

  const gForce = Math.sqrt(accel.x ** 2 + accel.y ** 2 + accel.z ** 2).toFixed(3);

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={[s.scroll, { paddingTop: 50 }]}>
        <Text style={s.heading}>Real-Time Data</Text>
        <Text style={s.hintSmall}>
          {Platform.OS === 'web'
            ? 'Sensors require a physical device. Use Expo Go for real data.'
            : 'Live device motion captured.'}
        </Text>

        {/* Tilt ball */}
        <View style={[s.centered, { marginBottom: 20 }]}>
          <TiltBall accel={accel} />
        </View>

        {/* G-Force pill */}
        <View style={s.gforcePill}>
          <Text style={s.gforceLabel}>Magnitude (G)</Text>
          <Text style={s.gforceVal}>{gForce}</Text>
        </View>

        {/* Accelerometer row */}
        <SensorRow title="Accelerometer (G)" data={accel} color="#C9A84C" />

        {/* Toggle */}
        <TouchableOpacity
          style={[s.btnPill, { marginTop: 16, backgroundColor: active ? C.danger + '90' : C.success + '90' }]}
          onPress={() => setActive((a) => !a)}
          activeOpacity={0.7}
        >
          <Text style={s.btnPillText}>{active ? 'Stop Sensor' : 'Start Sensor'}</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════
//  PROFILE / AUTH SCREEN
// ════════════════════════════════════════════════════════════════════════
function ProfileScreen() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) { setError('Please fill in all fields.'); return; }
    setBusy(true); setError('');
    try {
      const u = await firebaseSignIn(email.trim(), password);
      setUser(u);
    } catch (e) { setError(firebaseError(e)); }
    setBusy(false);
  };

  const handleRegister = async () => {
    if (!email || !password) { setError('Please fill in all fields.'); return; }
    setBusy(true); setError('');
    try {
      const u = await firebaseSignUp(email.trim(), password);
      setUser(u);
    } catch (e) { setError(firebaseError(e)); }
    setBusy(false);
  };

  const handleLogout = () => {
    setUser(null);
    setEmail('');
    setPassword('');
    setError('');
  };

  // ── Logged in ──
  if (user) {
    return (
      <View style={s.root}>
        <ScrollView contentContainerStyle={[s.scroll, { justifyContent: 'center', minHeight: '100%' }]}>
          <Ionicons name="person-circle-outline" size={80} color={C.accent} style={{ alignSelf: 'center', marginBottom: 16 }} />
          <Text style={s.heading}>Signed In</Text>
          <Text style={[s.sub, { marginBottom: 8 }]}>{user.email}</Text>

          <TouchableOpacity style={s.btnDanger} onPress={handleLogout} activeOpacity={0.7}>
            <Text style={s.btnPillText}>Sign Out</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  // ── Not logged in ──
  return (
    <View style={s.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.scroll, { justifyContent: 'center', minHeight: '100%' }]}
          keyboardShouldPersistTaps="handled">
          <Ionicons name="lock-closed-outline" size={48} color={C.accent} style={{ alignSelf: 'center', marginBottom: 8 }} />
          <Text style={s.heading}>Access the Oracle</Text>
          <Text style={[s.sub, { marginBottom: 28 }]}>Sign in or create an account</Text>

          {error ? <Text style={s.error}>{error}</Text> : null}

          <TextInput
            style={s.input}
            placeholder="Email"
            placeholderTextColor={C.textMuted}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <TextInput
            style={s.input}
            placeholder="Password"
            placeholderTextColor={C.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity style={s.btnPrimary} onPress={handleLogin} activeOpacity={0.7} disabled={busy}>
            {busy
              ? <ActivityIndicator color={C.bg} />
              : <Text style={s.btnPrimaryText}>Sign In</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={s.btnOutline} onPress={handleRegister} activeOpacity={0.7} disabled={busy}>
            <Text style={s.btnOutlineText}>Create Account</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════
//  NAVIGATION
// ════════════════════════════════════════════════════════════════════════
function OracleStackScreen() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Query" component={QueryScreen} />
      <Stack.Screen name="Revelation" component={RevelationScreen} />
    </Stack.Navigator>
  );
}

const THEME = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    primary: C.accent,
    background: C.bg,
    card: C.card,
    text: C.text,
    border: C.cardBorder,
    notification: C.accent,
  },
};

export default function App() {
  return (
    <NavigationContainer theme={THEME}>
      <StatusBar style="light" />
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: C.accent,
          tabBarInactiveTintColor: C.textMuted,
          tabBarStyle: {
            backgroundColor: C.card,
            borderTopColor: C.cardBorder,
            borderTopWidth: StyleSheet.hairlineWidth,
            paddingBottom: Platform.OS === 'ios' ? 20 : 6,
            paddingTop: 6,
            height: Platform.OS === 'ios' ? 84 : 60,
          },
          tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        }}
      >
        <Tab.Screen
          name="OracleTab"
          component={OracleStackScreen}
          options={{
            tabBarLabel: 'Oracle',
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? 'moon' : 'moon-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Sensors"
          component={SensorsScreen}
          options={{
            tabBarLabel: 'Sensors',
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? 'analytics' : 'analytics-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            tabBarLabel: 'Profile',
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color} />
            ),
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

// ════════════════════════════════════════════════════════════════════════
//  STYLES
// ════════════════════════════════════════════════════════════════════════
const s = StyleSheet.create({
  // ── Layout ──
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flexGrow: 1, padding: 20 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: C.accentDim, marginVertical: 20, opacity: 0.5 },

  // ── Shared text ──
  heading: { fontSize: 22, fontWeight: '300', color: C.text, textAlign: 'center', marginBottom: 4 },
  sub: { fontSize: 13, color: C.textDim, textAlign: 'center', letterSpacing: 2 },
  hint: { fontSize: 14, color: C.textDim, textAlign: 'center', lineHeight: 22 },
  hintSmall: { fontSize: 12, color: C.textMuted, marginBottom: 20 },
  italic: { fontSize: 14, color: C.textDim, fontStyle: 'italic' },
  error: { color: '#E74C3C', fontSize: 13, textAlign: 'center', marginBottom: 14, paddingHorizontal: 12 },

  // ── Shared card ──
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 14, padding: 14, marginBottom: 12 },

  // ── Shared input ──
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.cardBorder, borderRadius: 12, padding: 14, color: C.text, fontSize: 15, marginBottom: 12 },

  // ── Shared buttons ──
  btnPrimary: { backgroundColor: C.accent, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8, marginBottom: 10 },
  btnPrimaryText: { color: C.bg, fontWeight: '700', fontSize: 15 },
  btnOutline: { borderWidth: 1, borderColor: C.accent + '50', borderRadius: 12, padding: 16, alignItems: 'center' },
  btnOutlineText: { color: C.accent, fontWeight: '600', fontSize: 14 },
  btnDanger: { backgroundColor: C.danger, alignSelf: 'center', marginTop: 28, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 24 },
  btnPill: { alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
  btnPillText: { color: C.text, fontWeight: '700', fontSize: 13 },

  // ── Home screen ──
  homeHeader: { alignItems: 'center', paddingTop: 40, marginBottom: 28 },
  logo: { fontSize: 42, fontWeight: '200', color: C.accent, letterSpacing: 14 },
  logoIcon: { fontSize: 28, color: C.accent, marginBottom: 6 },

  // ── Hero card ──
  heroCard: { backgroundColor: C.card, borderWidth: 1, borderColor: C.accent + '50', borderRadius: 18, padding: 22, flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroIcon: { fontSize: 42, color: C.accent },
  heroLabel: { fontSize: 20, fontWeight: '700', color: C.accent, letterSpacing: 1, marginBottom: 4 },
  heroDesc: { fontSize: 14, fontWeight: '500', color: C.text, marginBottom: 2 },
  heroSub: { fontSize: 11, color: C.textDim, fontStyle: 'italic' },

  // ── Query screen ──
  badge: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: C.accent + '50', marginBottom: 32 },
  badgeText: { fontSize: 12, color: C.accent, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase' },
  queryInput: { backgroundColor: C.card, borderWidth: 1, borderColor: C.accent + '30', borderRadius: 14, padding: 16, color: C.text, fontSize: 16, minHeight: 80, textAlignVertical: 'top', marginBottom: 20 },
  queryHint: { fontSize: 13, color: C.accentDim, textAlign: 'center', fontStyle: 'italic', marginBottom: 20 },
  simBtn: { flexDirection: 'row', alignSelf: 'center', backgroundColor: C.accent, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, alignItems: 'center', gap: 8 },
  chaosOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: C.danger, zIndex: 10, pointerEvents: 'none' },
  chaosGlitch: { fontSize: 26, color: C.accent, fontWeight: '800', textAlign: 'center', opacity: 0.85, letterSpacing: 3, lineHeight: 38, marginBottom: 20 },

  // ── Revelation screen ──
  revelImg: { width: '100%', height: 200, borderRadius: 12, marginBottom: 28, backgroundColor: C.card },
  revelTitle: { fontSize: 34, fontWeight: '800', color: C.text, textAlign: 'center', letterSpacing: 1, marginBottom: 8 },
  revelDesc: { fontSize: 14, color: C.accent, textAlign: 'center', letterSpacing: 1.5, textTransform: 'uppercase', fontWeight: '500' },
  revelExtract: { fontSize: 17, color: '#DCDCDC', lineHeight: 28, textAlign: 'justify' },
  revelMeta: { fontSize: 12, color: C.textMuted, textAlign: 'center', marginTop: 8, textTransform: 'uppercase', letterSpacing: 1 },
  revelMetaText: { fontSize: 15, color: C.textDim, textAlign: 'center', marginTop: 6, fontStyle: 'italic' },
  againBtn: { alignSelf: 'center', marginTop: 36, paddingHorizontal: 28, paddingVertical: 14, borderWidth: 1, borderColor: C.accent + '60', borderRadius: 28 },

  // ── Tilt ball ──
  ballArea: { borderWidth: 1, borderColor: C.accent + '30', borderRadius: 14, overflow: 'hidden', backgroundColor: C.card },
  crossH: { position: 'absolute', top: '50%', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: C.accent + '25' },
  crossV: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: C.accent + '25' },
  ball: { position: 'absolute', width: BALL_SZ, height: BALL_SZ, borderRadius: BALL_SZ / 2 },

  // ── Sensor data ──
  gforcePill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24, borderWidth: 1, borderColor: C.accent + '40', marginBottom: 20 },
  gforceLabel: { fontSize: 12, color: C.textDim, fontWeight: '600' },
  gforceVal: { fontSize: 20, fontWeight: '700', color: C.accent },
  sensorTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, marginBottom: 10 },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, borderWidth: 1, borderRadius: 10, padding: 10, alignItems: 'center', gap: 2, backgroundColor: C.bg },
  pillKey: { fontSize: 10, fontWeight: '800' },
  pillVal: { fontSize: 14, fontWeight: '600', color: C.text },
});