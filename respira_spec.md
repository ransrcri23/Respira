# Respira — Especificación de Prototipo Funcional

## Contexto del proyecto

Respira es un videojuego terapéutico móvil donde la respiración y la relajación facial son el control principal. Para avanzar en el juego, el usuario debe respirar más despacio y soltar tensión facial. La cámara frontal detecta estas señales en tiempo real mediante procesamiento local (sin enviar datos a servidores externos). El progreso no depende de reflejos o precisión motora, sino de la capacidad de disminuir la activación fisiológica: avanzar implica calmarse.

Este prototipo es una aplicación web funcional de alta fidelidad. Debe ejecutarse en el navegador (Chrome preferiblemente), usando la cámara frontal del dispositivo.

---

## Stack tecnológico recomendado

- **HTML + CSS + JavaScript vanilla** (sin frameworks, para máxima portabilidad)
- **MediaPipe Face Mesh** (vía CDN) para detección facial y estimación de respiración
- **Web Audio API** para música y retroalimentación sonora
- **Canvas API** para los elementos visuales del juego

No usar React, Vue ni ningún framework. Todo en un solo archivo HTML autocontenido si es posible, o en una carpeta con estructura mínima.

---

## Paleta visual y estilo

El juego debe sentirse tranquilo, seguro y etéreo. No debe haber elementos de alta activación.

- **Fondo:** Degradado suave de azul profundo a azul-verde oscuro (`#0a1628` → `#0d2b3e`)
- **Partículas y elementos:** Tonos de teal y azul claro con opacidad (`#1a9e8f`, `#4dd0c4`, `#7ee8e0`)
- **Texto:** Blanco con opacidad alta (`rgba(255,255,255,0.9)`)
- **Acentos:** Teal suave (`#0A7B6B`) y ámbar muy suave para alertas (`#BA7517`)
- **Tipografía:** System font stack con fallback a sans-serif. Pesos: 300 (body), 500 (títulos)
- **Animaciones:** Suaves, lentas, con easing `ease-in-out`. Sin flashes ni transiciones abruptas
- **Sin colores estridentes, sin rojo, sin efectos estroboscópicos**

---

## Arquitectura de la aplicación

La app tiene tres flujos definidos según la investigación de usuarios:

### Flujo A — Primer uso
`Splash` → `Onboarding` → `Calibración` → `Menú principal` → `Nivel` → `Cierre de sesión` → `¿Continuar?`

### Flujo B — Uso recurrente
`Splash` → `Menú principal` → `Calibración rápida` → `Nivel` → `Cierre de sesión` → `¿Continuar?`

### Flujo C — Acceso express (crisis)
`Splash` → `Botón express visible` → `Sesi\u00f3n de 3 minutos` → `Cierre express`

Usar una variable global `appState` que controle en qué pantalla está el usuario y si es primera vez o no (localStorage para persistir entre sesiones).

---

## Pantallas requeridas

### 1. Splash Screen
- Logo "Respira" centrado con animación de fade-in suave
- Subtítulo: *"el videojuego donde calmarte es la única forma de ganar"*
- Detección automática de si es primera vez (localStorage `respira_onboarded`)
- Si es primera vez → ir a Onboarding después de 2 segundos
- Si no es primera vez → mostrar botón "Continuar" y botón pequeño "Sesión express" (Flujo C)

---

### 2. Onboarding (solo primer uso)
Secuencia de 4 tarjetas con navegación por botón "Siguiente":

**Tarjeta 1 — Bienvenida**
- Título: "Bienvenido a Respira"
- Texto: "Este juego se controla con tu respiración y tu rostro. No necesitás tocar la pantalla para jugar."
- Ícono: animación suave de onda de respiración

**Tarjeta 2 — Cómo funciona**
- Título: "Tu cuerpo es el control"
- Texto: "La cámara frontal detecta tus patrones de respiración y la tensión en tu rostro. Al respirar más despacio y soltar tensión, el mundo del juego avanza."
- Importante: mostrar claramente "La cámara no graba ni guarda imágenes. Todo el procesamiento ocurre en tu dispositivo."

**Tarjeta 3 — Privacidad**
- Título: "Tu privacidad es nuestra prioridad"
- Texto: "Ninguna imagen tuya es enviada a ningún servidor. Respira procesa las señales localmente y no almacena video ni fotos de tu rostro."
- Ícono: candado o escudo

**Tarjeta 4 — Advertencia de seguridad**
- Título: "Importante"
- Texto: "Respira es una herramienta de apoyo preventivo, no un sustituto de atención profesional. Si experimentás síntomas intensos como mareos, hiperventilación o malestar, pausá el uso."
- Botón de recursos de ayuda (puede ser un enlace placeholder)
- Botón principal: "Comenzar"

Al completar onboarding → guardar `respira_onboarded = true` en localStorage → ir a Calibración.

---

### 3. Calibración
**Propósito:** Establecer la línea base respiratoria del usuario.

**UI:**
- Título: "Vamos a conocer tu respiración"
- Instrucción: "Respirá con normalidad durante 15 segundos. No hagas nada especial."
- Círculo animado que pulsa suavemente para acompañar (no guiar) la respiración
- Barra de progreso de 0 a 15 segundos
- Al completar → texto: "Listo. Ya conocemos tu ritmo natural."
- Botón: "Comenzar a jugar"

**Técnica de estimación de respiración:**
Usar MediaPipe Face Mesh. Trackear el punto de la nariz (landmark 1) y el mentón (landmark 152). La variación vertical entre estos dos puntos a lo largo del tiempo da una señal proxy de respiración (el pecho y el cuello se mueven levemente al respirar). Durante la calibración, calcular la frecuencia de esta oscilación y guardarla como `baselineBreathingRate` en el estado global.

Alternativamente, si MediaPipe es demasiado complejo de calibrar, usar la variación del landmark de la nariz en el eje Y como señal única.

---

### 4. Menú principal
- Título: "Respira"
- Subtítulo: "¿Qué querés practicar hoy?"
- **Nivel 1 — "El Bosque Tranquilo":** descripción breve, duración estimada 3 min, botón "Jugar"
- **Nivel 2 — "El Océano en Calma":** descripción breve, duración estimada 5 min, botón "Jugar"
- **Sesión express:** botón pequeño secundario "Tengo 2 minutos" → Flujo C
- Footer pequeño: "Respira no reemplaza atención profesional"

---

### 5. Niveles de juego

#### Mecánica central (aplica a ambos niveles)

**Detección en tiempo real:**

```javascript
// Señales detectadas via MediaPipe Face Mesh
const breathingSignal = detectBreathing(landmarks); // 0.0 (agitado) a 1.0 (calmo)
const facialRelaxation = detectFacialRelaxation(landmarks); // 0.0 (tenso) a 1.0 (relajado)
const calmScore = (breathingSignal * 0.6) + (facialRelaxation * 0.4); // Score compuesto
```

**Detección de relajación facial:**
- Distancia entre cejas (landmarks 107 y 336): menor distancia = mayor tensión
- Apertura de la mandíbula (landmarks 13 y 14): ligeramente abierta = más relajado
- Normalizar contra la calibración baseline del usuario

**Retroalimentación visual continua:**
- Un indicador discreto en esquina superior (pequeño círculo o barra) que muestra el calmScore actual
- El entorno visual responde gradualmente al calmScore: más calmo = más luminoso, más saturado, más elementos visibles
- Si calmScore < 0.3 durante más de 5 segundos → mostrar sugerencia suave: "Intentá exhalar un poco más despacio"

**Retroalimentación sonora:**
- Música ambiental de fondo (Web Audio API, sintetizada proceduralmente o archivo MP3 cargado localmente)
- Sonidos sutiles cuando el calmScore sube (campana suave, nota ascendente)
- Sin sonidos de error ni alertas sonoras negativas

---

#### Nivel 1 — El Bosque Tranquilo
**Concepto:** El usuario controla a un punto de luz (o una partícula) que flota a través de un bosque nocturno. Al respirar despacio, la partícula asciende suavemente. Al soltar tensión facial, aparecen más partículas/estrellas en el entorno.

**Implementación con Canvas:**
- Fondo: degradado oscuro con siluetas de árboles en la base (simples formas negras)
- Partícula principal: círculo luminoso teal con halo suave
- Posición Y de la partícula = función inversa del calmScore (más calmo = más arriba)
- Al alcanzar calmScore > 0.7 por más de 3 segundos → "desbloquear" un elemento: aparece una nueva estrella, un árbol se ilumina, o una luciérnaga aparece
- El nivel "completa" cuando se desbloquean 5 elementos (aproximadamente 3 minutos de práctica)
- Partículas flotantes de fondo que se mueven más lento cuando el calmScore es alto

**Variables de dificultad:**
- Nivel 1 es más tolerante: el calmScore necesario para avanzar es 0.5
- El umbral baja gradualmente si el usuario no alcanza el score en 30 segundos (para evitar frustración)

---

#### Nivel 2 — El Océano en Calma
**Concepto:** El usuario guía una burbuja de luz a través de agua profunda hacia la superficie. La burbuja sube más rápido con respiración lenta y profunda.

**Implementación con Canvas:**
- Fondo: degradado de azul profundo (base) a azul claro (superficie)
- Burbuja principal: círculo semitransparente con brillo interno
- Velocidad de ascenso = función directa del calmScore
- Obstáculos suaves: corrientes de agua (líneas ondulantes) que la burbuja debe esquivar respirando
- Al llegar a la superficie → animación de explosión suave de luz y partículas
- El nivel completa cuando la burbuja llega a la superficie 3 veces
- Duración aproximada: 5 minutos

**Umbral:** calmScore necesario para avanzar es 0.6 (ligeramente más exigente que Nivel 1)

---

### 6. Cierre de sesión
Aparece al completar un nivel o al presionar "Terminar" dentro del juego.

**UI:**
- Animación de fade suave
- Título: "Hiciste algo bueno por vos hoy"
- Texto personalizado según el nivel completado:
  - Nivel 1: "Pasaste tiempo en el bosque tranquilo. Llevá esa calma contigo."
  - Nivel 2: "Llegaste a la superficie. Tu respiración te llevó ahí."
- Indicador visual del calmScore promedio de la sesión (ej: "Tu calma promedio: 68%")
- Dos botones:
  - "Jugar otro nivel" → vuelve al menú principal
  - "Terminar" → vuelve al Splash (Flujo B para la próxima vez)
- Advertencia discreta: "Recordá que Respira es un apoyo, no un tratamiento médico."

---

### 7. Sesión express (Flujo C)
- Sin onboarding, sin menú
- Calibración automática de 5 segundos
- Nivel 1 con duración máxima de 3 minutos (timer visible)
- Cierre express con mensaje corto
- Accesible desde Splash y desde Menú principal

---

## Gestión de la cámara

```javascript
// Solicitar acceso a cámara
async function initCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 640, height: 480 }
    });
    videoElement.srcObject = stream;
    // MediaPipe procesa el video en tiempo real
    // NO mostrar el video al usuario durante el juego
    // Solo usar los landmarks para las señales
  } catch (err) {
    // Si el usuario niega la cámara → mostrar pantalla de error amigable
    showCameraError();
  }
}

function showCameraError() {
  // Mensaje: "Respira necesita acceso a la cámara para funcionar."
  // Instrucciones para habilitar en el navegador
  // Opción: "Jugar sin cámara" (modo demo con señales simuladas)
}
```

**Importante:** El video de la cámara NO debe mostrarse en pantalla durante el juego. Solo los landmarks se usan internamente. Esto refuerza la privacidad y evita distracciones.

**Modo demo:** Si la cámara no está disponible, simular las señales con una función sinusoidal que oscila naturalmente. Esto permite que el prototipo sea evaluable incluso sin cámara.

---

## Modo demo (sin cámara)

Cuando no hay acceso a cámara o el usuario lo prefiere:

```javascript
function simulateBreathing(time) {
  // Simula ciclo respiratorio de ~4 segundos
  const cycle = (Math.sin(time * 0.0025) + 1) / 2; // 0 a 1
  return cycle;
}

function simulateFacialRelaxation(time) {
  // Simula relajación gradual con algo de variabilidad
  const base = Math.min(0.3 + (time * 0.00005), 0.85);
  const noise = Math.sin(time * 0.007) * 0.1;
  return Math.max(0, Math.min(1, base + noise));
}
```

---

## Estado global de la aplicación

```javascript
const appState = {
  currentScreen: 'splash',        // splash | onboarding | calibration | menu | level | closing | express
  isFirstTime: true,              // leer de localStorage
  currentLevel: null,             // 1 | 2 | 'express'
  baselineBreathingRate: null,    // calculado en calibración
  sessionStartTime: null,
  sessionCalmScores: [],          // array de scores durante la sesión
  sessionCalmAverage: 0,
  levelProgress: 0,               // 0 a 1
  unlockedElements: 0,            // para Nivel 1
  bubbleSurfaces: 0,              // para Nivel 2
  cameraAvailable: false,
  demoMode: false,
};
```

---

## Instrumentos de medición para pruebas de usabilidad

Estos no son parte del juego en sí, pero el prototipo debe facilitar su aplicación. Al finalizar cada sesión de prueba, mostrar:

### SEQ (Single Ease Question)
Después de cada tarea completada durante la prueba:
- Pregunta: "¿Qué tan fácil fue completar esta tarea?"
- Escala: 1 (Muy difícil) a 7 (Muy fácil)
- Implementar como una pantalla simple post-tarea durante las sesiones de prueba

### SUS (System Usability Scale)
Al finalizar la sesión completa de prueba:
- 10 preguntas con escala Likert 1-5
- Las preguntas son las estándar del SUS en español

Las preguntas SUS en español:
1. Creo que me gustaría usar este sistema frecuentemente.
2. Encontré el sistema innecesariamente complejo.
3. Pensé que el sistema era fácil de usar.
4. Creo que necesitaría el apoyo de una persona técnica para poder usar este sistema.
5. Encontré que las diversas funciones de este sistema estaban bien integradas.
6. Pensé que había demasiada inconsistencia en este sistema.
7. Imagino que la mayoría de las personas aprendería a usar este sistema muy rápidamente.
8. Encontré el sistema muy incómodo de usar.
9. Me sentí muy seguro usando el sistema.
10. Necesité aprender muchas cosas antes de poder usar este sistema.

Implementar como pantalla final opcional (activada por el evaluador, no por el usuario normal).

---

## Consideraciones de UX críticas (derivadas de la investigación)

Estas decisiones de diseño están respaldadas por los hallazgos del Avance 2:

1. **Sin evaluaciones ni tareas adicionales** (Raiver Rivera abandonó Lifen por esto): el juego no debe pedir al usuario que complete formularios, lea instrucciones largas ni haga evaluaciones dentro del flujo normal.

2. **Onboarding máximo 4 tarjetas** (derivado del requerimiento de entender en 60 segundos): cada tarjeta debe ser legible en menos de 15 segundos.

3. **Privacidad visible desde el inicio** (48% de encuestados mencionó privacidad de datos): el mensaje sobre procesamiento local debe aparecer en el onboarding Y como tooltip disponible durante el juego.

4. **Sin estímulos visuales intensos** (Kamila Araya): sin flashes, sin colores estridentes, sin transiciones abruptas. Toda animación debe tener duración mínima de 300ms con easing suave.

5. **Música ambiental disponible** (mencionada por los 3 entrevistados): incluir música generada proceduralmente o archivo de audio ambiental. Debe poder silenciarse fácilmente.

6. **Acceso express visible** (CJM fase de crisis): el botón de sesión express debe ser visible desde el splash sin necesidad de navegar menús.

7. **Retroalimentación de éxito, no de error** (diseño centrado en calma): cuando el usuario no alcanza el calmScore requerido, el feedback debe ser una sugerencia suave, nunca una señal de error.

8. **Uso en privado** (los 3 entrevistados): el juego está diseñado para uso individual en espacios privados. No incluir features sociales ni compartir.

---

## Heurísticas de Nielsen aplicadas al diseño

El prototipo debe cumplir conscientemente con las 10 heurísticas. Decisiones de diseño por heurística:

1. **Visibilidad del estado:** Indicador discreto de calmScore siempre visible. Barra de progreso del nivel.
2. **Relación con el mundo real:** Metáforas naturales (bosque, océano, luz, burbuja). Lenguaje simple y cálido.
3. **Control y libertad:** Botón "Terminar" siempre disponible durante el juego. Poder pausar.
4. **Consistencia:** Mismo estilo visual en todas las pantallas. Mismo comportamiento de botones.
5. **Prevención de errores:** Confirmar antes de salir si hay sesión en progreso.
6. **Reconocimiento sobre recuerdo:** Iconos claros. Instrucciones visibles en pantalla, no en memoria.
7. **Flexibilidad:** Flujo express para usuarios recurrentes. Modo demo sin cámara.
8. **Diseño estético y minimalista:** Solo la información necesaria en cada pantalla. Sin elementos decorativos innecesarios.
9. **Recuperación de errores:** Mensaje amigable si la cámara falla. Modo demo como fallback.
10. **Ayuda y documentación:** Tooltip de privacidad accesible. Instrucciones breves en cada pantalla de juego.

---

## Estructura de archivos sugerida

```
respira/
├── index.html          # App completa o punto de entrada
├── css/
│   └── styles.css      # Estilos globales
├── js/
│   ├── app.js          # Estado global y navegación entre pantallas
│   ├── camera.js       # Gestión de cámara y MediaPipe
│   ├── detection.js    # Lógica de detección de respiración y tensión facial
│   ├── levels/
│   │   ├── level1.js   # El Bosque Tranquilo
│   │   └── level2.js   # El Océano en Calma
│   ├── audio.js        # Música ambiental y efectos de sonido
│   └── sus.js          # Pantallas de SUS y SEQ para pruebas
└── assets/
    └── audio/          # Archivos de audio ambiental (opcional)
```

---

## Guía de estrategia de contenido

Esta guía define el tono, voz y textos de cada pantalla de Respira. Cada decisión de contenido está justificada por los hallazgos de la investigación de usuarios del Avance 2.

### Principios de contenido

**1. Tono: cálido, no clínico**
Derivado de Kamila Araya: *"Sería como una forma innovadora que no sea tan centralizada en que uno tiene ansiedad."* El contenido nunca debe sonar a terapia, diagnóstico ni tratamiento. Debe sonar a un acompañante amable.

- ✅ "Hiciste algo bueno por vos hoy"
- ✅ "Tu respiración te llevó ahí"
- ❌ "Sesión de manejo de ansiedad completada"
- ❌ "Reducción de estrés: 68%"

**2. Voz: segunda persona informal (vos)**
El público objetivo es costarricense. El uso de "vos" en lugar de "tú" es culturalmente coherente y reduce la distancia. Consistente en toda la app.

**3. Instrucciones: máximo una oración por pantalla**
Derivado del requerimiento crítico de entender en 60 segundos. Cada instrucción debe ser leíble en menos de 5 segundos.

- ✅ "Respirá con normalidad durante 15 segundos."
- ❌ "Para que el sistema pueda establecer tu línea base respiratoria, necesitamos que respires de manera normal y sin esfuerzo durante los próximos 15 segundos."

**4. Retroalimentación: siempre positiva o neutral, nunca punitiva**
Derivado de Raiver Rivera: abandonó Lifen porque le generaba carga adicional. Nunca mostrar mensajes de error, fracaso ni frustración.

- ✅ "Intentá exhalar un poco más despacio"
- ✅ "Casi llegás, seguí respirando"
- ❌ "Señal no detectada"
- ❌ "Respiración insuficiente"

**5. Privacidad: proactiva y visible**
Derivado de la encuesta (48% mencionó privacidad de datos). El mensaje de privacidad debe aparecer sin que el usuario lo busque.

---

### Textos por pantalla

#### Splash
- **Título:** Respira
- **Subtítulo:** *el videojuego donde calmarte es la única forma de ganar*
- **Botón principal (primer uso):** Comenzar
- **Botón principal (uso recurrente):** Seguir jugando
- **Botón secundario:** Sesión rápida · 2 min

#### Onboarding — Tarjeta 1
- **Título:** Bienvenido a Respira
- **Cuerpo:** Este juego se controla con tu respiración y tu rostro. No necesitás tocar la pantalla para jugar.
- **Botón:** Siguiente

#### Onboarding — Tarjeta 2
- **Título:** Tu cuerpo es el control
- **Cuerpo:** Al respirar más despacio y soltar la tensión del rostro, el mundo del juego avanza. Cuanto más calmado estés, más lejos llegás.
- **Nota de privacidad:** 🔒 La cámara no graba ni guarda imágenes. Todo el procesamiento ocurre en tu dispositivo.
- **Botón:** Siguiente

#### Onboarding — Tarjeta 3
- **Título:** Tu privacidad es nuestra prioridad
- **Cuerpo:** Ninguna imagen tuya es enviada a ningún servidor. Respira procesa las señales localmente y no almacena video ni fotos de tu rostro.
- **Botón:** Siguiente

#### Onboarding — Tarjeta 4
- **Título:** Antes de comenzar
- **Cuerpo:** Respira es una herramienta de apoyo preventivo. No reemplaza atención profesional. Si sentís mareos, hiperventilación o malestar, pausá el uso.
- **Enlace:** Recursos de salud mental en Costa Rica
- **Botón:** Estoy listo

#### Calibración
- **Título:** Vamos a conocer tu respiración
- **Instrucción:** Respirá con normalidad durante 15 segundos. No hagas nada especial.
- **Durante el proceso:** [barra de progreso animada]
- **Al completar:** Listo. Ya conocemos tu ritmo natural.
- **Botón:** Comenzar a jugar

#### Menú principal
- **Título:** ¿Qué querés practicar hoy?
- **Nivel 1:** El Bosque Tranquilo · Una caminata entre árboles. Dejá que tu respiración encienda las luces. · ~3 min
- **Nivel 2:** El Océano en Calma · Guiá una burbuja hacia la superficie con la fuerza de tu calma. · ~5 min
- **Botón secundario:** Tengo 2 minutos → sesión express
- **Footer:** Respira no reemplaza atención profesional

#### Durante el juego — retroalimentación suave (calmScore < 0.3)
- "Intentá exhalar un poco más despacio"
- "Soltá los hombros si podés"
- "Casi llegás, seguí respirando"

#### Durante el juego — retroalimentación positiva (calmScore > 0.7)
- [sin texto, solo retroalimentación visual y sonora]

#### Cierre de sesión — Nivel 1 completado
- **Título:** Hiciste algo bueno por vos hoy
- **Cuerpo:** Pasaste tiempo en el bosque tranquilo. Llevá esa calma contigo.
- **Dato:** Tu calma promedio fue de [X]%
- **Botón principal:** Jugar otro nivel
- **Botón secundario:** Terminar por hoy
- **Footer:** Recordá que Respira es un apoyo, no un tratamiento médico.

#### Cierre de sesión — Nivel 2 completado
- **Título:** Llegaste a la superficie
- **Cuerpo:** Tu respiración te llevó ahí. Eso siempre estuvo en vos.
- **Dato:** Tu calma promedio fue de [X]%
- **Botones:** igual que Nivel 1

#### Cierre express
- **Título:** Bien hecho
- **Cuerpo:** Tomaste 2 minutos para vos. Eso importa.
- **Botón:** Cerrar

#### Error de cámara
- **Título:** Necesitamos acceso a la cámara
- **Cuerpo:** Respira usa la cámara frontal para detectar tu respiración. No grabamos ni guardamos nada.
- **Instrucción:** Habilitá el acceso en la configuración de tu navegador y recargá la página.
- **Botón alternativo:** Jugar en modo demo

---

## Escala de severidad para issues de usabilidad

Durante las pruebas de usabilidad se registran todos los problemas encontrados. Cada issue se clasifica según la siguiente escala, basada en la escala de severidad de Nielsen Norman Group:

| Nivel | Nombre | Descripción | Acción recomendada |
|---|---|---|---|
| 0 | Sin problema | El evaluador detecta algo pero no es realmente un problema de usabilidad | No requiere acción |
| 1 | Cosmético | Problema menor que no interfiere con el flujo. El usuario lo nota pero lo supera fácilmente | Corregir solo si hay tiempo |
| 2 | Menor | Causa fricción o confusión momentánea. El usuario eventualmente completa la tarea | Corregir en siguiente iteración |
| 3 | Mayor | El usuario tiene dificultad significativa para completar la tarea. Requiere ayuda o abandona temporalmente | Corregir con alta prioridad |
| 4 | Catastrófico | El usuario no puede completar la tarea. Bloquea el flujo principal o genera rechazo hacia el producto | Corregir antes de cualquier prueba adicional |

**Criterios adicionales de priorización:**
- Un issue de severidad 2 que afecta a 3 o más usuarios se trata como severidad 3
- Un issue que contradice directamente un requerimiento crítico del Avance 2 sube automáticamente un nivel de severidad
- Un issue relacionado con privacidad o seguridad se trata siempre como severidad 4 independientemente de su impacto aparente

**Plantilla de registro de issue:**

```
ID: ISSUE-XX
Tarea: [número de tarea durante la que ocurrió]
Usuario(s): [ID de participantes que lo experimentaron]
Descripción: [qué pasó exactamente]
Heurística de Nielsen relacionada: [número y nombre]
Severidad: [0-4]
Recomendación: [qué cambiar y cómo]
```

---

## Protocolo de pruebas de usabilidad

### Participantes
- **Cantidad:** 3 a 5 usuarios
- **Perfil:** Adultos de 16 a 45 años que experimentan estrés o ansiedad leve a moderada en su vida cotidiana, usuarios de smartphone con cámara frontal
- **Preferiblemente:** Personas distintas a las entrevistadas en el Avance 2, para evitar sesgo de familiaridad con el proyecto
- **Reclutamiento:** Red de contactos del equipo (familiares, amigos, compañeros de trabajo)

### Materiales necesarios
- Computadora o dispositivo móvil con el prototipo funcionando y cámara frontal disponible
- Formulario de consentimiento informado (puede ser verbal, dejar constancia grabada)
- Cronómetro
- Plantilla de registro por sesión (ver abajo)
- Acceso a la pantalla de SUS y SEQ dentro del prototipo

### Guión de apertura para el facilitador

Leer textualmente al inicio de cada sesión:

> *"Gracias por participar. Vamos a explorar juntos una aplicación que estamos desarrollando. Lo que estamos evaluando es el diseño de la app, no tus habilidades ni tu conocimiento. No hay respuestas correctas ni incorrectas.*
>
> *Te voy a pedir que uses la app como si estuvieras en tu casa, solo. Si en algún momento tenés un pensamiento o una duda, decílo en voz alta aunque no parezca importante. Yo voy a estar aquí observando pero no te voy a ayudar a menos que sea absolutamente necesario.*
>
> *La sesión dura aproximadamente 30 minutos. Podés detenerte en cualquier momento si querés. ¿Tenés alguna pregunta antes de comenzar?"*

### Tareas a evaluar

Entregar cada tarea por escrito al usuario, una a la vez. No pasar a la siguiente hasta que la anterior esté completada o el usuario declare que no puede completarla.

| # | Tarea | Descripción para el usuario | Criterio de éxito |
|---|---|---|---|
| T1 | Primer uso | "Abrí la app y completá el proceso de inicio por primera vez." | Llega al menú principal sin ayuda |
| T2 | Nivel 1 | "Jugá el Nivel 1 — El Bosque Tranquilo — hasta que el juego te indique que terminaste." | Completa el nivel o avanza al menos 50% |
| T3 | Sesión express | "Encontrá la forma de hacer una sesión rápida de 2 minutos." | Activa el flujo express desde cualquier punto |
| T4 | Salir del juego | "Salí del juego desde dentro de un nivel sin completarlo." | Regresa al menú o al splash correctamente |

### Registro de métricas por tarea

Para cada tarea registrar:

- **Tiempo en tarea:** segundos desde que se entrega la tarea hasta que se completa o abandona
- **Resultado:** Éxito completo / Éxito con dificultad / Abandono
- **Errores:** número de acciones incorrectas o caminos equivocados
- **Comentarios espontáneos:** transcribir textualmente lo que el usuario dice en voz alta
- **Observaciones del facilitador:** comportamiento no verbal relevante (hesitación, frustración, sorpresa positiva)
- **SEQ:** puntaje 1-7 inmediatamente después de la tarea

### Registro de métricas de sesión completa

Al finalizar todas las tareas:
- **SUS:** aplicar las 10 preguntas en orden
- **Impresión general:** pregunta abierta — "¿Qué fue lo que más te gustó? ¿Qué cambiarías?"
- **Intención de uso:** "¿Usarías una app como esta en tu vida cotidiana? ¿En qué momentos?"

### Plantilla de registro por participante

```
SESIÓN DE PRUEBA DE USABILIDAD — RESPIRA
=========================================
Participante ID: P-0X
Fecha: 
Facilitador: 
Modalidad: Presencial / Remota
Dispositivo usado:
Cámara disponible: Sí / No (modo demo)

TAREA 1 — Primer uso
  Tiempo: __ segundos
  Resultado: Éxito completo / Éxito con dificultad / Abandono
  Errores: __
  SEQ: __ / 7
  Comentarios:
  Observaciones:

TAREA 2 — Nivel 1
  Tiempo: __ segundos
  Resultado: Éxito completo / Éxito con dificultad / Abandono
  Errores: __
  SEQ: __ / 7
  Comentarios:
  Observaciones:

TAREA 3 — Sesión express
  Tiempo: __ segundos
  Resultado: Éxito completo / Éxito con dificultad / Abandono
  Errores: __
  SEQ: __ / 7
  Comentarios:
  Observaciones:

TAREA 4 — Salir del juego
  Tiempo: __ segundos
  Resultado: Éxito completo / Éxito con dificultad / Abandono
  Errores: __
  SEQ: __ / 7
  Comentarios:
  Observaciones:

SUS — PUNTAJES
  P1: __  P2: __  P3: __  P4: __  P5: __
  P6: __  P7: __  P8: __  P9: __  P10: __
  Score SUS calculado: __

IMPRESIÓN GENERAL
  Lo que más gustó:
  Lo que cambiaría:
  Intención de uso:

ISSUES IDENTIFICADOS
  ISSUE-XX: [descripción · severidad · heurística]
```

### Cálculo del SUS

El SUS produce un score de 0 a 100. Fórmula de cálculo:

1. Para preguntas impares (1, 3, 5, 7, 9): restar 1 al puntaje dado por el usuario
2. Para preguntas pares (2, 4, 6, 8, 10): restar el puntaje del usuario de 5
3. Sumar los 10 valores resultantes
4. Multiplicar por 2.5

**Interpretación del score SUS:**
- 90-100: Excelente (A)
- 80-89: Bueno (B)
- 70-79: Aceptable (C)
- 60-69: Pobre (D)
- < 60: Inaceptable (F)

Un score por encima de 68 se considera por encima del promedio de la industria.

### Cálculo del SEQ

El SEQ es una sola pregunta por tarea en escala de 1 a 7.

- Promediar los puntajes de todos los participantes para cada tarea
- Un promedio de 5.5 o superior indica que la tarea es percibida como fácil
- Comparar el SEQ de cada tarea contra las métricas de rendimiento (tiempo y tasa de éxito) para identificar discrepancias entre percepción y rendimiento

---

## Prompt sugerido para comenzar con Claude Opus

Podés usar este texto como punto de partida para la sesión en VS Code con Claude Code:

---

*Necesito que construyas un prototipo funcional de alta fidelidad llamado "Respira", un videojuego terapéutico móvil que se controla con respiración y expresión facial via cámara frontal. Lee el archivo `respira_spec.md` completo antes de escribir una sola línea de código. Luego comenzá por la estructura de archivos y el index.html con la pantalla de Splash y la navegación base entre pantallas. Cuando tengas eso funcionando, continuamos con el Onboarding, luego la Calibración, luego el Menú, luego los dos niveles. Trabajemos en orden, pantalla por pantalla, verificando que cada una funcione antes de avanzar a la siguiente.*

---

## Notas para las pruebas de usabilidad

Una vez que el prototipo esté listo, las pruebas se aplican a 3-5 usuarios del perfil definido (adultos 16-45 años con estrés o ansiedad leve a moderada). Para cada sesión de prueba registrar:

- **Tasa de éxito por tarea:** ¿Completó el onboarding? ¿Completó el nivel 1? ¿Encontró la sesión express?
- **Tiempo en tarea:** Cronometrar cada tarea desde que el facilitador la enuncia hasta que el usuario la completa o abandona
- **Tasa de error:** Número de acciones incorrectas o momentos de confusión por tarea
- **SEQ:** Aplicar después de cada tarea
- **SUS:** Aplicar al finalizar la sesión completa
- **Observaciones cualitativas:** Anotar comentarios espontáneos y comportamientos relevantes

Tareas a evaluar:
1. "Abrí la app y completá el proceso de inicio por primera vez"
2. "Jugá el Nivel 1 hasta que el juego te diga que terminaste"
3. "Encontrá la forma de hacer una sesión rápida de 2 minutos"
4. "Salí del juego desde dentro del nivel"
