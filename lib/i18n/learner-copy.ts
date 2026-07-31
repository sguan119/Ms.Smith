import type { DirectorResponseLanguage } from "@/lib/director/types";

type LearnerCopy = {
  acknowledgement: string;
  demoOpening: string;
  demoStartOver: string;
  voiceFallbackTitle: string;
  voiceFallbackMessage: string;
  voiceFallbackContinuation: string;
  directorFallbackTitle: string;
  directorFallbackMessage: string;
  offTopicRedirect: string;
};

const LEARNER_COPY = {
  en: {
    acknowledgement: "I hear you. Let me connect that to the lesson.",
    demoOpening:
      "Hi there! Since this is a hackathon demo and time is limited, let's start straight from the bench and see how the learning rate changes the training trajectory. You can interrupt me at any time; and if you'd rather learn from the beginning, I'll start from the top of the course right away.",
    demoStartOver: "Sure, let's start from the beginning.",
    voiceFallbackTitle: "Voice unavailable — text Director active",
    voiceFallbackMessage:
      "Voice interrupted. Continuing in the same class by text.",
    voiceFallbackContinuation:
      "Continuing this same class by keyboard through the text Director; board, bench, and conversation are preserved.",
    directorFallbackTitle: "Director connection unavailable",
    directorFallbackMessage:
      "The Director is temporarily unavailable. Your board, bench, and class history are safe; keep experimenting or retry with your next message.",
    offTopicRedirect:
      "I can't create unrelated content during this lesson. Let's return to the active learning-rate experiment.",
  },
  zh: {
    acknowledgement: "我听到了。让我把这和课程内容联系起来。",
    demoOpening:
      "你好！因为这是黑客松演示，时间有限，我们直接从实验台开始，看看学习率如何改变训练轨迹。你可以随时打断我；如果你更愿意从头学习，我会马上从课程开头讲起。",
    demoStartOver: "好的，我们从头开始。",
    voiceFallbackTitle: "语音不可用——文字 Director 已启用",
    voiceFallbackMessage: "语音已中断。我们将通过文字继续同一节课。",
    voiceFallbackContinuation:
      "请通过键盘与文字 Director 继续；白板、实验台和对话记录都已保留。",
    directorFallbackTitle: "Director 连接不可用",
    directorFallbackMessage:
      "Director 暂时不可用。你的白板、实验台和课堂记录都很安全；请继续实验，或在下一条消息中重试。",
    offTopicRedirect:
      "这节课中我不能创作无关内容。让我们回到当前的学习率实验。",
  },
  es: {
    acknowledgement: "Te escucho. Déjame relacionar eso con la lección.",
    demoOpening:
      "¡Hola! Como esta es una demostración para un hackatón y el tiempo es limitado, empecemos directamente en el laboratorio y veamos cómo la tasa de aprendizaje cambia la trayectoria de entrenamiento. Puedes interrumpirme en cualquier momento; y si prefieres aprender desde el principio, comenzaré de inmediato desde el inicio del curso.",
    demoStartOver: "Claro, empecemos desde el principio.",
    voiceFallbackTitle: "Voz no disponible — Director de texto activo",
    voiceFallbackMessage:
      "La voz se interrumpió. Continuamos la misma clase por texto.",
    voiceFallbackContinuation:
      "Continúa esta misma clase con el teclado mediante el Director de texto; la pizarra, el laboratorio y la conversación se conservan.",
    directorFallbackTitle: "Conexión con el Director no disponible",
    directorFallbackMessage:
      "El Director no está disponible temporalmente. Tu pizarra, el laboratorio y el historial de la clase están a salvo; sigue experimentando o vuelve a intentarlo con tu próximo mensaje.",
    offTopicRedirect:
      "No puedo crear contenido no relacionado durante esta lección. Volvamos al experimento activo sobre la tasa de aprendizaje.",
  },
  fr: {
    acknowledgement: "Je vous entends. Relions cela à la leçon.",
    demoOpening:
      "Bonjour ! Comme il s'agit d'une démonstration de hackathon et que le temps est limité, commençons directement par le laboratoire et observons comment le taux d'apprentissage modifie la trajectoire d'entraînement. Vous pouvez m'interrompre à tout moment ; et si vous préférez apprendre depuis le début, je reprendrai immédiatement le cours depuis le départ.",
    demoStartOver: "Bien sûr, commençons depuis le début.",
    voiceFallbackTitle: "Voix indisponible — Director texte actif",
    voiceFallbackMessage:
      "La voix a été interrompue. Nous poursuivons le même cours par écrit.",
    voiceFallbackContinuation:
      "Poursuivez ce même cours au clavier avec le Director texte ; le tableau, le laboratoire et la conversation sont conservés.",
    directorFallbackTitle: "Connexion au Director indisponible",
    directorFallbackMessage:
      "Le Director est temporairement indisponible. Votre tableau, le laboratoire et l'historique du cours sont protégés ; continuez vos essais ou réessayez avec votre prochain message.",
    offTopicRedirect:
      "Je ne peux pas créer de contenu sans rapport pendant cette leçon. Revenons à l'expérience en cours sur le taux d'apprentissage.",
  },
  de: {
    acknowledgement:
      "Ich höre dich. Lass mich das mit der Lektion verbinden.",
    demoOpening:
      "Hallo! Da dies eine Hackathon-Demo ist und die Zeit begrenzt ist, beginnen wir direkt im Labor und sehen uns an, wie die Lernrate den Trainingsverlauf verändert. Du kannst mich jederzeit unterbrechen; und wenn du lieber von Anfang an lernen möchtest, beginne ich sofort ganz am Anfang des Kurses.",
    demoStartOver: "Gern, beginnen wir von Anfang an.",
    voiceFallbackTitle: "Sprache nicht verfügbar — Text-Director aktiv",
    voiceFallbackMessage:
      "Die Sprachverbindung wurde unterbrochen. Wir setzen denselben Kurs per Text fort.",
    voiceFallbackContinuation:
      "Setze denselben Kurs über die Tastatur mit dem Text-Director fort; Tafel, Labor und Gespräch bleiben erhalten.",
    directorFallbackTitle: "Director-Verbindung nicht verfügbar",
    directorFallbackMessage:
      "Der Director ist vorübergehend nicht verfügbar. Deine Tafel, das Labor und der Kursverlauf sind sicher; experimentiere weiter oder versuche es mit deiner nächsten Nachricht erneut.",
    offTopicRedirect:
      "Ich kann während dieser Lektion keine themenfremden Inhalte erstellen. Kehren wir zum aktuellen Lernratenexperiment zurück.",
  },
  ja: {
    acknowledgement: "聞こえました。授業の内容と結び付けてみましょう。",
    demoOpening:
      "こんにちは！これはハッカソンのデモで時間が限られているため、すぐに実験台から始めて、学習率が学習の軌跡をどう変えるか見てみましょう。いつでも私の説明を止められます。また、最初から学びたい場合は、すぐにコースの冒頭から始めます。",
    demoStartOver: "もちろん、最初から始めましょう。",
    voiceFallbackTitle: "音声を利用できません — テキスト Director が有効です",
    voiceFallbackMessage:
      "音声が中断されました。同じ授業をテキストで続けます。",
    voiceFallbackContinuation:
      "テキスト Director にキーボードで入力して同じ授業を続けてください。ボード、実験台、会話は保持されています。",
    directorFallbackTitle: "Director に接続できません",
    directorFallbackMessage:
      "Director は一時的に利用できません。ボード、実験台、授業履歴は保護されています。実験を続けるか、次のメッセージでもう一度お試しください。",
    offTopicRedirect:
      "この授業中に無関係な内容を作ることはできません。進行中の学習率の実験に戻りましょう。",
  },
  ko: {
    acknowledgement: "잘 들었어요. 그 내용을 수업과 연결해 볼게요.",
    demoOpening:
      "안녕하세요! 해커톤 데모라 시간이 제한되어 있으니 바로 실험대로 가서 학습률이 훈련 궤적을 어떻게 바꾸는지 살펴봅시다. 언제든 제 설명을 중단해도 됩니다. 처음부터 배우고 싶다면 곧바로 과정의 시작부터 진행할게요.",
    demoStartOver: "물론이죠. 처음부터 시작합시다.",
    voiceFallbackTitle: "음성을 사용할 수 없음 — 텍스트 Director 활성화됨",
    voiceFallbackMessage:
      "음성이 중단되었습니다. 같은 수업을 텍스트로 계속합니다.",
    voiceFallbackContinuation:
      "텍스트 Director에 키보드로 입력해 같은 수업을 계속하세요. 보드, 실험대, 대화 내용은 그대로 보존됩니다.",
    directorFallbackTitle: "Director 연결을 사용할 수 없음",
    directorFallbackMessage:
      "Director를 일시적으로 사용할 수 없습니다. 보드, 실험대, 수업 기록은 안전합니다. 계속 실험하거나 다음 메시지에서 다시 시도하세요.",
    offTopicRedirect:
      "이 수업 중에는 관련 없는 콘텐츠를 만들 수 없습니다. 진행 중인 학습률 실험으로 돌아갑시다.",
  },
  pt: {
    acknowledgement: "Estou ouvindo. Deixe-me relacionar isso à lição.",
    demoOpening:
      "Olá! Como esta é uma demonstração de hackathon e o tempo é limitado, vamos começar diretamente no laboratório e ver como a taxa de aprendizado muda a trajetória de treinamento. Você pode me interromper a qualquer momento; e, se preferir aprender desde o início, começarei imediatamente pelo começo do curso.",
    demoStartOver: "Claro, vamos começar do início.",
    voiceFallbackTitle: "Voz indisponível — Director de texto ativo",
    voiceFallbackMessage:
      "A voz foi interrompida. Continuaremos a mesma aula por texto.",
    voiceFallbackContinuation:
      "Continue esta mesma aula pelo teclado com o Director de texto; o quadro, o laboratório e a conversa estão preservados.",
    directorFallbackTitle: "Conexão com o Director indisponível",
    directorFallbackMessage:
      "O Director está temporariamente indisponível. Seu quadro, o laboratório e o histórico da aula estão seguros; continue experimentando ou tente novamente na próxima mensagem.",
    offTopicRedirect:
      "Não posso criar conteúdo sem relação com a aula. Vamos voltar ao experimento ativo sobre a taxa de aprendizado.",
  },
} as const satisfies Record<DirectorResponseLanguage, LearnerCopy>;

export function learnerCopy(language: DirectorResponseLanguage): LearnerCopy {
  return LEARNER_COPY[language];
}

export function isDemoOpening(text: string | undefined): boolean {
  return Object.values(LEARNER_COPY).some(
    (copy) => copy.demoOpening === text,
  );
}
