export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  type: OnboardingStepType;
  isCompleted: boolean;
  isRequired: boolean;
  order: number;
  estimatedTime: number; // in minutes
  tutorialContent?: TutorialContent;
  validationCriteria?: ValidationCriteria;
}

export enum OnboardingStepType {
  TUTORIAL = 'tutorial',
  WALLET_SETUP = 'wallet_setup',
  PROFILE_CREATION = 'profile_creation',
  FIRST_POST = 'first_post',
  ENGAGEMENT = 'engagement',
  STAKING_INTRO = 'staking_intro',
  MARKETPLACE_INTRO = 'marketplace_intro',
  CROSS_CHAIN_INTRO = 'cross_chain_intro'
}

export interface TutorialContent {
  modules: TutorialModule[];
  interactiveElements: InteractiveElement[];
  resources: EducationalResource[];
}

export interface TutorialModule {
  id: string;
  title: string;
  content: string;
  videoUrl?: string;
  duration: number;
  isCompleted: boolean;
  quiz?: Quiz;
}

export interface InteractiveElement {
  id: string;
  type: 'demo' | 'simulation' | 'guided_action';
  title: string;
  description: string;
  actionRequired: string;
  completionCriteria: string;
}

export interface Quiz {
  id: string;
  questions: QuizQuestion[];
  passingScore: number;
  attempts: number;
  maxAttempts: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'multiple_choice' | 'true_false' | 'fill_blank';
  options?: string[];
  correctAnswer: string | number;
  explanation: string;
}

export interface EducationalResource {
  id: string;
  title: string;
  type: 'article' | 'video' | 'infographic' | 'glossary';
  url: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
}

export interface ValidationCriteria {
  type: 'wallet_connected' | 'profile_complete' | 'post_created' | 'engagement_made' | 'quiz_passed';
  parameters?: Record<string, any>;
}

export interface OnboardingProgress {
  userId: string;
  currentStep: string;
  completedSteps: string[];
  totalSteps: number;
  completionPercentage: number;
  startedAt: Date;
  lastActivityAt: Date;
  estimatedTimeRemaining: number;
  achievements: OnboardingAchievement[];
}

export interface OnboardingAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: Date;
  rewardTokens?: number;
}

export interface OnboardingAnalytics {
  stepCompletionRates: Record<string, number>;
  averageCompletionTime: Record<string, number>;
  dropOffPoints: string[];
  userFeedback: OnboardingFeedback[];
  conversionMetrics: ConversionMetrics;
}

export interface OnboardingFeedback {
  stepId: string;
  rating: number;
  comment?: string;
  difficulty: 'too_easy' | 'just_right' | 'too_hard';
  submittedAt: Date;
}

export interface ConversionMetrics {
  totalStarted: number;
  totalCompleted: number;
  completionRate: number;
  averageTimeToComplete: number;
  retentionAfter7Days: number;
  retentionAfter30Days: number;
}

export interface ContextualHelp {
  id: string;
  trigger: HelpTrigger;
  content: HelpContent;
  position: 'tooltip' | 'modal' | 'sidebar' | 'inline';
  priority: 'low' | 'medium' | 'high';
}

export interface HelpTrigger {
  type: 'hover' | 'click' | 'focus' | 'error' | 'time_based';
  selector?: string;
  condition?: string;
  delay?: number;
}

export interface HelpContent {
  title: string;
  description: string;
  steps?: string[];
  videoUrl?: string;
  relatedResources?: EducationalResource[];
}

export interface UserGuidance {
  userId: string;
  currentContext: string;
  suggestedActions: GuidanceAction[];
  adaptiveHints: AdaptiveHint[];
  progressInsights: ProgressInsight[];
}

export interface GuidanceAction {
  id: string;
  title: string;
  description: string;
  actionType: 'navigate' | 'click' | 'input' | 'wait';
  target?: string;
  priority: number;
}

export interface AdaptiveHint {
  id: string;
  content: string;
  triggerCondition: string;
  displayCount: number;
  maxDisplays: number;
  effectiveness: number;
}

export interface ProgressInsight {
  type: 'milestone' | 'suggestion' | 'encouragement' | 'warning';
  message: string;
  actionable: boolean;
  relatedStep?: string;
}