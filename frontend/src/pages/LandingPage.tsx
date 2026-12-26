
import { useState, useEffect } from 'react';

const LandingPage = () => {
  const [showAbout, setShowAbout] = useState(false);

  const [currentWord, setCurrentWord] = useState(0);
  
  const words = ['Learn', 'Create', 'Discover', 'Achieve'];

  useEffect(() => {
  
    
    const wordInterval = setInterval(() => {
      setCurrentWord((prev) => (prev + 1) % words.length);
    }, 2000);

    return () => {

      clearInterval(wordInterval);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 overflow-hidden">
      {/* Subtle floating shapes */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-purple-200/20 dark:bg-purple-500/10 rounded-full blur-3xl animate-float-slow"></div>
        <div className="absolute bottom-20 right-1/4 w-80 h-80 bg-blue-200/20 dark:bg-blue-500/10 rounded-full blur-3xl animate-float-slower"></div>
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Hero Section */}
        <div className="flex-1 flex items-center justify-center px-8 py-20">
          <div className="max-w-6xl mx-auto text-center">
            
            {/* Main Logo */}
            <div className="mb-12 animate-fade-in-up">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl shadow-2xl shadow-indigo-500/25 mb-8 transform hover:scale-105 transition-all duration-500">
                <span className="text-3xl">🤖</span>
              </div>
              <h1 className="text-7xl md:text-8xl font-extralight text-slate-800 dark:text-white mb-4 tracking-tight">
                NotePilot
              </h1>
              <div className="text-4xl md:text-5xl font-light text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 mb-8">
                AI
              </div>
            </div>

            {/* Dynamic tagline */}
            <div className="mb-16 animate-fade-in-up delay-300">
              <p className="text-2xl md:text-3xl text-slate-600 dark:text-slate-300 font-light mb-4">
                Designed to help you{' '}
                <span className="inline-block w-32 text-left">
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 font-medium transition-all duration-500 transform">
                    {words[currentWord]}
                  </span>
                </span>
              </p>
              <p className="text-lg text-slate-500 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
                Your AI co-pilot for turning PDFs and notes into summaries, flashcards, and quizzes.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-6 justify-center mb-20 animate-fade-in-up delay-500">
              <a 
                href="/register" 
                className="group px-12 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full text-lg font-medium shadow-xl shadow-indigo-500/25 hover:shadow-2xl hover:shadow-indigo-500/40 transition-all duration-300 transform hover:-translate-y-1 no-underline"
              >
                <span className="flex items-center justify-center gap-3">
                  Get Started
                  <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </span>
              </a>
              
              <a 
                href="/login" 
                className="group px-12 py-4 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-full text-lg font-medium shadow-lg hover:shadow-xl border border-slate-200 dark:border-slate-700 transition-all duration-300 transform hover:-translate-y-1 no-underline"
              >
                Sign In
              </a>
            </div>

            {/* Feature Preview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 max-w-5xl mx-auto animate-fade-in-up delay-700">
              {[
                { icon: '💬', title: 'Smart Chat', desc: 'Conversational AI' },
                { icon: '📚', title: 'Study Plans', desc: 'Personalized learning' },
                { icon: '🧠', title: 'Quiz Generator', desc: 'Test knowledge' },
                { icon: '📊', title: 'Progress Tracking', desc: 'Monitor growth' }
              ].map((feature, index) => (
                <div 
                  key={index}
                  className="group p-8 bg-white/60 dark:bg-slate-800/60 backdrop-blur-xl rounded-3xl border border-slate-200/50 dark:border-slate-700/50 hover:bg-white/80 dark:hover:bg-slate-800/80 transition-all duration-500 transform hover:-translate-y-2 hover:shadow-xl"
                >
                  <div className="text-4xl mb-4 group-hover:scale-110 transition-transform duration-300">
                    {feature.icon}
                  </div>
                  <h3 className="text-xl font-semibold text-slate-800 dark:text-white mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Stats Section */}
        <div className="py-20 border-t border-slate-200 dark:border-slate-700 animate-fade-in-up delay-1000">
          <div className="max-w-4xl mx-auto px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center">
              {[
                { number: '10K+', label: 'Students Helped', color: 'text-indigo-600' },
                { number: '99%', label: 'Accuracy Rate', color: 'text-purple-600' },
                { number: '24/7', label: 'Available Support', color: 'text-blue-600' }
              ].map((stat, index) => (
                <div key={index} className="group">
                  <div className={`text-5xl font-light ${stat.color} mb-4 group-hover:scale-110 transition-transform duration-300`}>
                    {stat.number}
                  </div>
                  <div className="text-slate-600 dark:text-slate-400 text-lg">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer with Creator */}
        <div className="py-16 border-t border-slate-200 dark:border-slate-700">
          <div className="max-w-4xl mx-auto px-8 text-center">
            <div className="mb-8">
              <p className="text-slate-500 dark:text-slate-400 text-lg mb-4">
                Crafted with passion by
              </p>
              <button
                onClick={() => setShowAbout(!showAbout)}
                className="group inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 text-slate-800 dark:text-slate-200 rounded-2xl font-medium hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1"
              >
                <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center text-xl">
                  👨‍💻
                </div>
                <div className="text-left">
                  <div className="font-semibold">Satyam</div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">Full Stack Developer</div>
                </div>
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced About Modal */}
      {showAbout && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-md flex items-center justify-center z-50 p-6 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 max-w-lg w-full shadow-2xl animate-scale-in border border-slate-200 dark:border-slate-700">
            <div className="text-center">
              {/* Avatar */}
              <div className="w-24 h-24 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full mx-auto mb-8 flex items-center justify-center text-3xl shadow-xl">
                👨‍💻
              </div>
              
              {/* Content */}
              <h3 className="text-3xl font-light text-slate-800 dark:text-white mb-6">
                About Satyam
              </h3>
              
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed mb-8 text-lg">
                A passionate developer focused on creating beautiful, functional applications that make a difference. 
                I believe technology should be elegant, accessible, and empowering.
              </p>

              {/* Skills */}
              <div className="flex justify-center gap-4 mb-8">
                {['React', 'AI/ML', 'Node.js'].map((skill, i) => (
                  <span key={i} className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full text-sm font-medium">
                    {skill}
                  </span>
                ))}
              </div>
              
              {/* Close button */}
              <button
                onClick={() => setShowAbout(false)}
                className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-2xl font-medium hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

  <style>{`
        @keyframes fade-in-up {
          from {
            opacity: 0;
            transform: translateY(40px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes scale-in {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes float-slow {
          0%, 100% { transform: translate(0, 0px); }
          50% { transform: translate(-20px, -20px); }
        }

        @keyframes float-slower {
          0%, 100% { transform: translate(0, 0px); }
          50% { transform: translate(20px, -15px); }
        }

        .animate-fade-in-up {
          animation: fade-in-up 1s ease-out forwards;
        }

        .animate-fade-in {
          animation: fade-in 0.3s ease-out forwards;
        }

        .animate-scale-in {
          animation: scale-in 0.3s ease-out forwards;
        }

        .animate-float-slow {
          animation: float-slow 8s ease-in-out infinite;
        }

        .animate-float-slower {
          animation: float-slower 10s ease-in-out infinite;
        }

        .delay-300 { animation-delay: 300ms; }
        .delay-500 { animation-delay: 500ms; }
        .delay-700 { animation-delay: 700ms; }
        .delay-1000 { animation-delay: 1000ms; }
      `}</style>
    </div>
  );
};

export default LandingPage;