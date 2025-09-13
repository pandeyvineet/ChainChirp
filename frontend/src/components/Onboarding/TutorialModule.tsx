import React, { useState, useEffect } from 'react';
import { OnboardingStep, TutorialModule as TutorialModuleType, Quiz, QuizQuestion } from '../../types/onboarding';
import { onboardingService } from '../../services/OnboardingService';

interface TutorialModuleProps {
  step: OnboardingStep;
  onValidationDataChange: (data: any) => void;
  validationData?: any;
}

export const TutorialModule: React.FC<TutorialModuleProps> = ({
  step,
  onValidationDataChange,
  validationData
}) => {
  const [currentModuleIndex, setCurrentModuleIndex] = useState(0);
  const [completedModules, setCompletedModules] = useState<Set<string>>(new Set());
  const [currentQuiz, setCurrentQuiz] = useState<Quiz | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, any>>({});
  const [quizResults, setQuizResults] = useState<{ score: number; passed: boolean } | null>(null);
  const [showVideo, setShowVideo] = useState(false);

  const modules = step.tutorialContent?.modules || [];
  const currentModule = modules[currentModuleIndex];

  useEffect(() => {
    // Update validation data based on completion status
    const allModulesCompleted = modules.every(module => completedModules.has(module.id));
    const quizPassed = currentModule?.quiz ? quizResults?.passed === true : true;
    
    onValidationDataChange({
      tutorialCompleted: allModulesCompleted && quizPassed,
      completedModules: Array.from(completedModules),
      quizPassed
    });
  }, [completedModules, quizResults, modules, currentModule, onValidationDataChange]);

  const handleModuleComplete = async (moduleId: string) => {
    try {
      await onboardingService.completeTutorialModule('user-id', moduleId);
      setCompletedModules(prev => new Set([...prev, moduleId]));
      
      // Show quiz if available
      const module = modules.find(m => m.id === moduleId);
      if (module?.quiz) {
        setCurrentQuiz(module.quiz);
      } else {
        // Move to next module
        if (currentModuleIndex < modules.length - 1) {
          setCurrentModuleIndex(currentModuleIndex + 1);
        }
      }
    } catch (error) {
      console.error('Error completing tutorial module:', error);
    }
  };

  const handleQuizSubmit = async () => {
    if (!currentQuiz) return;

    try {
      const results = await onboardingService.submitQuiz('user-id', currentQuiz.id, quizAnswers);
      setQuizResults(results);
      
      if (results.passed) {
        // Move to next module
        if (currentModuleIndex < modules.length - 1) {
          setCurrentModuleIndex(currentModuleIndex + 1);
        }
        setCurrentQuiz(null);
        setQuizAnswers({});
      }
    } catch (error) {
      console.error('Error submitting quiz:', error);
    }
  };

  const handleQuizRetry = () => {
    setQuizAnswers({});
    setQuizResults(null);
  };

  const getSimplifiedExplanation = async (concept: string): Promise<string> => {
    return await onboardingService.getSimplifiedExplanation(concept);
  };

  const renderQuizQuestion = (question: QuizQuestion, index: number) => {
    const handleAnswerChange = (value: any) => {
      setQuizAnswers(prev => ({
        ...prev,
        [question.id]: value
      }));
    };

    switch (question.type) {
      case 'multiple_choice':
        return (
          <div key={question.id} className="mb-6">
            <h4 className="font-medium text-gray-900 mb-3">
              {index + 1}. {question.question}
            </h4>
            <div className="space-y-2">
              {question.options?.map((option, optionIndex) => (
                <label key={optionIndex} className="flex items-center">
                  <input
                    type="radio"
                    name={question.id}
                    value={optionIndex}
                    checked={quizAnswers[question.id] === optionIndex}
                    onChange={(e) => handleAnswerChange(parseInt(e.target.value))}
                    className="mr-3"
                  />
                  <span className="text-gray-700">{option}</span>
                </label>
              ))}
            </div>
          </div>
        );

      case 'true_false':
        return (
          <div key={question.id} className="mb-6">
            <h4 className="font-medium text-gray-900 mb-3">
              {index + 1}. {question.question}
            </h4>
            <div className="space-y-2">
              <label className="flex items-center">
                <input
                  type="radio"
                  name={question.id}
                  value="true"
                  checked={quizAnswers[question.id] === 'true'}
                  onChange={(e) => handleAnswerChange(e.target.value)}
                  className="mr-3"
                />
                <span className="text-gray-700">True</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name={question.id}
                  value="false"
                  checked={quizAnswers[question.id] === 'false'}
                  onChange={(e) => handleAnswerChange(e.target.value)}
                  className="mr-3"
                />
                <span className="text-gray-700">False</span>
              </label>
            </div>
          </div>
        );

      case 'fill_blank':
        return (
          <div key={question.id} className="mb-6">
            <h4 className="font-medium text-gray-900 mb-3">
              {index + 1}. {question.question}
            </h4>
            <input
              type="text"
              value={quizAnswers[question.id] || ''}
              onChange={(e) => handleAnswerChange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter your answer..."
            />
          </div>
        );

      default:
        return null;
    }
  };

  if (!currentModule) {
    return (
      <div className="text-center py-8">
        <div className="text-green-600 mb-4">
          <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">
          Tutorial Complete!
        </h3>
        <p className="text-gray-600">
          Congratulations! You've completed all tutorial modules.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Module Navigation */}
      <div className="flex items-center justify-between bg-gray-50 rounded-lg p-4">
        <div>
          <h3 className="font-semibold text-gray-900">
            Module {currentModuleIndex + 1} of {modules.length}
          </h3>
          <p className="text-sm text-gray-600">{currentModule.title}</p>
        </div>
        <div className="flex space-x-2">
          {modules.map((module, index) => (
            <div
              key={module.id}
              className={`w-3 h-3 rounded-full ${
                completedModules.has(module.id)
                  ? 'bg-green-500'
                  : index === currentModuleIndex
                  ? 'bg-blue-500'
                  : 'bg-gray-300'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Quiz Mode */}
      {currentQuiz && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-center mb-4">
            <svg className="w-6 h-6 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            <h3 className="text-lg font-semibold text-blue-900">Knowledge Check</h3>
          </div>

          {quizResults ? (
            <div className="text-center">
              <div className={`text-6xl mb-4 ${quizResults.passed ? 'text-green-500' : 'text-red-500'}`}>
                {quizResults.passed ? '🎉' : '😔'}
              </div>
              <h4 className="text-xl font-semibold mb-2">
                {quizResults.passed ? 'Great Job!' : 'Not Quite There'}
              </h4>
              <p className="text-gray-600 mb-4">
                You scored {quizResults.score}% (passing score: {currentQuiz.passingScore}%)
              </p>
              {!quizResults.passed && currentQuiz.attempts < currentQuiz.maxAttempts && (
                <button
                  onClick={handleQuizRetry}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  Try Again ({currentQuiz.maxAttempts - currentQuiz.attempts} attempts left)
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-4 mb-6">
                {currentQuiz.questions.map((question, index) => 
                  renderQuizQuestion(question, index)
                )}
              </div>
              <button
                onClick={handleQuizSubmit}
                disabled={Object.keys(quizAnswers).length < currentQuiz.questions.length}
                className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                Submit Quiz
              </button>
            </>
          )}
        </div>
      )}

      {/* Regular Module Content */}
      {!currentQuiz && (
        <>
          {/* Video Section */}
          {currentModule.videoUrl && (
            <div className="bg-gray-900 rounded-lg overflow-hidden">
              {showVideo ? (
                <div className="aspect-video">
                  <iframe
                    src={currentModule.videoUrl}
                    className="w-full h-full"
                    allowFullScreen
                    title={currentModule.title}
                  />
                </div>
              ) : (
                <div className="aspect-video flex items-center justify-center bg-gray-800">
                  <button
                    onClick={() => setShowVideo(true)}
                    className="flex items-center space-x-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
                  >
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                    </svg>
                    <span>Play Video ({currentModule.duration} min)</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Content */}
          <div className="prose max-w-none">
            <div dangerouslySetInnerHTML={{ __html: currentModule.content }} />
          </div>

          {/* Interactive Elements */}
          {step.tutorialContent?.interactiveElements && (
            <div className="space-y-4">
              {step.tutorialContent.interactiveElements.map((element) => (
                <div key={element.id} className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <h4 className="font-semibold text-yellow-900 mb-2">{element.title}</h4>
                  <p className="text-yellow-800 mb-3">{element.description}</p>
                  <div className="bg-yellow-100 rounded p-3">
                    <p className="text-sm font-medium text-yellow-900 mb-1">Try this:</p>
                    <p className="text-sm text-yellow-800">{element.actionRequired}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Module Completion */}
          <div className="flex justify-between items-center pt-6 border-t">
            <div className="text-sm text-gray-500">
              Duration: {currentModule.duration} minutes
            </div>
            <button
              onClick={() => handleModuleComplete(currentModule.id)}
              disabled={completedModules.has(currentModule.id)}
              className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {completedModules.has(currentModule.id) ? 'Completed ✓' : 'Mark Complete'}
            </button>
          </div>
        </>
      )}

      {/* Educational Resources */}
      {step.tutorialContent?.resources && step.tutorialContent.resources.length > 0 && (
        <div className="bg-gray-50 rounded-lg p-4">
          <h4 className="font-semibold text-gray-900 mb-3">Additional Resources</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {step.tutorialContent.resources.map((resource) => (
              <a
                key={resource.id}
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center p-3 bg-white rounded border hover:shadow-md transition-shadow"
              >
                <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                  {resource.type === 'video' && '🎥'}
                  {resource.type === 'article' && '📄'}
                  {resource.type === 'infographic' && '📊'}
                  {resource.type === 'glossary' && '📚'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{resource.title}</p>
                  <p className="text-xs text-gray-500">{resource.difficulty}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};