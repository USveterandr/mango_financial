import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar, Users, Target, Award, Check, X, ChevronRight,
  Sparkles, TrendingUp, TrendingDown, Star, Gift, Trophy,
  MessageCircle, ThumbsUp, Heart, PartyPopper, Zap, CheckCircle2
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface FamilyMember {
  id: string;
  name: string;
  avatar: string;
  role: 'parent' | 'child';
  points: number;
  badges: Badge[];
}

interface Badge {
  id: string;
  name: string;
  icon: string;
  description: string;
  earnedAt: string;
}

interface WeeklyGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  assignedTo: string[];
  category: 'savings' | 'spending' | 'debt' | 'charity';
  status: 'active' | 'completed' | 'failed';
}

interface Meeting {
  id: string;
  date: string;
  attendedBy: string[];
  highlights: string[];
  goals: WeeklyGoal[];
  completed: boolean;
}

interface FridayFinanceMeetingProps {
  familyMembers?: FamilyMember[];
  weeklyGoals?: WeeklyGoal[];
  currentMeeting?: Meeting;
  familyBalance?: number;
  currencySymbol?: string;
  theme?: any;
  onStartMeeting?: () => void;
  onGoalComplete?: (goalId: string) => void;
  onAwardBadge?: (memberId: string, badge: Badge) => void;
  onUpdateGoal?: (goal: WeeklyGoal) => void;
}

const BADGES: Badge[] = [
  { id: 'saver', name: 'Super Saver', icon: '🏆', description: 'Saved over $100 this week', earnedAt: '' },
  { id: 'streak', name: '7-Day Streak', icon: '🔥', description: '7 days of positive habits', earnedAt: '' },
  { id: 'debt-crusher', name: 'Debt Crusher', icon: '💪', description: 'Paid extra on debt', earnedAt: '' },
  { id: 'goal-getter', name: 'Goal Getter', icon: '🎯', description: 'Completed weekly goal', earnedAt: '' },
  { id: 'team-player', name: 'Team Player', icon: '🤝', description: 'Helped family member', earnedAt: '' },
  { id: 'smart-spender', name: 'Smart Spender', icon: '🧠', description: 'Stayed under budget', earnedAt: '' },
];

const DEFAULT_GOALS: WeeklyGoal[] = [
  { id: '1', title: 'Save $50 for emergency fund', targetAmount: 50, currentAmount: 32, assignedTo: ['1', '2'], category: 'savings', status: 'active' },
  { id: '2', title: 'No impulse purchases', targetAmount: 0, currentAmount: 0, assignedTo: ['1', '2', '3'], category: 'spending', status: 'active' },
  { id: '3', title: 'Meal prep 3 times', targetAmount: 3, currentAmount: 2, assignedTo: ['1'], category: 'spending', status: 'active' },
];

const DEFAULT_MEMBERS: FamilyMember[] = [
  { id: '1', name: 'Mom', avatar: '👩', role: 'parent', points: 450, badges: [BADGES[0], BADGES[1]] },
  { id: '2', name: 'Dad', avatar: '👨', role: 'parent', points: 420, badges: [BADGES[0]] },
  { id: '3', name: 'Emma', avatar: '👧', role: 'child', points: 280, badges: [BADGES[3]] },
  { id: '4', name: 'Jack', avatar: '👦', role: 'child', points: 150, badges: [] },
];

export function FridayFinanceMeeting({
  familyMembers = DEFAULT_MEMBERS,
  weeklyGoals = DEFAULT_GOALS,
  currentMeeting,
  familyBalance = 12500,
  currencySymbol = '$',
  theme,
  onStartMeeting,
  onGoalComplete,
  onAwardBadge,
  onUpdateGoal,
}: FridayFinanceMeetingProps) {
  const [isMeetingActive, setIsMeetingActive] = useState(false);
  const [meetingStep, setMeetingStep] = useState<'welcome' | 'review' | 'goals' | 'badges' | 'complete'>('welcome');
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [showGoalModal, setShowGoalModal] = useState(false);

  const completedGoals = weeklyGoals.filter(g => g.status === 'completed').length;
  const totalGoals = weeklyGoals.length;
  const overallProgress = totalGoals > 0 ? (completedGoals / totalGoals) * 100 : 0;

  const startMeeting = () => {
    setIsMeetingActive(true);
    setMeetingStep('welcome');
    onStartMeeting?.();
  };

  const advanceStep = () => {
    const steps: Array<'welcome' | 'review' | 'goals' | 'badges' | 'complete'> = 
      ['welcome', 'review', 'goals', 'badges', 'complete'];
    const currentIndex = steps.indexOf(meetingStep);
    if (currentIndex < steps.length - 1) {
      setMeetingStep(steps[currentIndex + 1]);
    }
  };

  const awardBadge = (memberId: string, badge: Badge) => {
    onAwardBadge?.(memberId, badge);
  };

  const weekProgress = Math.min(100, (familyBalance / 15000) * 100);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-pink-50 to-rose-50 rounded-2xl p-6 border border-pink-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-pink-500 flex items-center justify-center">
              <Calendar size={24} className="text-white" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-pink-900">Friday Finance Meeting</h3>
              <p className="text-sm text-pink-700">Weekly family financial check-in & gamification</p>
            </div>
          </div>
          <button
            onClick={startMeeting}
            className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-xl font-bold flex items-center gap-2 shadow-lg hover:shadow-xl transition-all"
          >
            <Calendar size={18} />
            Start Weekly Meeting
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Family Balance</p>
          <p className="text-xl font-bold text-emerald-600">{currencySymbol}{familyBalance.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Goals Progress</p>
          <p className="text-xl font-bold text-pink-600">{completedGoals}/{totalGoals}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Total Points</p>
          <p className="text-xl font-bold text-amber-600">{familyMembers.reduce((sum, m) => sum + m.points, 0)}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Badges Earned</p>
          <p className="text-xl font-bold text-violet-600">{familyMembers.reduce((sum, m) => sum + m.badges.length, 0)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Family Leaderboard */}
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Trophy size={18} className="text-amber-500" />
            Family Leaderboard
          </h4>
          
          <div className="space-y-3">
            {familyMembers
              .sort((a, b) => b.points - a.points)
              .map((member, index) => (
                <motion.div
                  key={member.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-xl transition-colors cursor-pointer",
                    index === 0 ? "bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200" : "bg-gray-50 hover:bg-gray-100"
                  )}
                  onClick={() => setSelectedMember(selectedMember?.id === member.id ? null : member)}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
                    index === 0 ? "bg-amber-400 text-white" : index === 1 ? "bg-gray-400 text-white" : index === 2 ? "bg-amber-600 text-white" : "bg-gray-200 text-gray-600"
                  )}>
                    {index + 1}
                  </div>
                  <span className="text-2xl">{member.avatar}</span>
                  <div className="flex-1">
                    <p className="font-semibold text-sm">{member.name}</p>
                    <p className="text-xs text-gray-500">{member.badges.length} badges</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-pink-600">{member.points}</p>
                    <p className="text-xs text-gray-400">points</p>
                  </div>
                </motion.div>
              ))}
          </div>
        </div>

        {/* Weekly Goals */}
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-bold text-gray-900 flex items-center gap-2">
              <Target size={18} className="text-pink-500" />
              Weekly Goals
            </h4>
            <button
              onClick={() => setShowGoalModal(true)}
              className="text-sm text-pink-600 font-semibold hover:text-pink-700"
            >
              + Add Goal
            </button>
          </div>

          <div className="space-y-3">
            {weeklyGoals.map(goal => {
              const progress = goal.category === 'savings' 
                ? Math.min((goal.currentAmount / goal.targetAmount) * 100, 100)
                : goal.category === 'spending'
                  ? goal.currentAmount
                  : Math.min((goal.currentAmount / goal.targetAmount) * 100, 100);
              
              return (
                <div key={goal.id} className="p-4 bg-gray-50 rounded-xl">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-semibold text-sm text-gray-900">{goal.title}</p>
                      <p className="text-xs text-gray-500">
                        {goal.assignedTo.map(id => familyMembers.find(m => m.id === id)?.name).join(', ')}
                      </p>
                    </div>
                    {goal.status === 'completed' ? (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full flex items-center gap-1">
                        <CheckCircle2 size={12} /> Done
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-full">
                        Active
                      </span>
                    )}
                  </div>
                  
                  {goal.category === 'savings' && (
                    <div className="mt-2">
                      <div className="h-2 bg-pink-100 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min((goal.currentAmount / goal.targetAmount) * 100, 100)}%` }}
                          className="h-full bg-gradient-to-r from-pink-400 to-rose-500 rounded-full"
                        />
                      </div>
                      <div className="flex justify-between mt-1 text-xs">
                        <span className="text-gray-500">{currencySymbol}{goal.currentAmount} saved</span>
                        <span className="text-pink-600 font-medium">Goal: {currencySymbol}{goal.targetAmount}</span>
                      </div>
                    </div>
                  )}
                  
                  {goal.category === 'spending' && (
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full rounded-full transition-all",
                            goal.currentAmount >= goal.targetAmount ? "bg-emerald-500" : "bg-amber-500"
                          )}
                          style={{ width: `${Math.min((goal.currentAmount / goal.targetAmount) * 100, 100)}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium">{goal.currentAmount}/{goal.targetAmount}</span>
                    </div>
                  )}

                  {goal.status !== 'completed' && (
                    <button
                      onClick={() => onGoalComplete?.(goal.id)}
                      className="mt-2 w-full py-1.5 text-xs font-semibold text-pink-600 bg-pink-50 rounded-lg hover:bg-pink-100 transition-colors flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 size={14} /> Mark Complete
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Available Badges */}
      <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
        <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Award size={18} className="text-amber-500" />
          Available Badges
        </h4>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {BADGES.map(badge => (
            <div key={badge.id} className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-xl p-3 text-center border border-amber-100">
              <span className="text-3xl">{badge.icon}</span>
              <p className="font-semibold text-xs mt-2 text-amber-900">{badge.name}</p>
              <p className="text-[10px] text-amber-600 mt-1">{badge.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Meeting Modal */}
      <AnimatePresence>
        {isMeetingActive && (
          <MeetingModal
            step={meetingStep}
            familyMembers={familyMembers}
            weeklyGoals={weeklyGoals}
            familyBalance={familyBalance}
            currencySymbol={currencySymbol}
            onNext={advanceStep}
            onClose={() => setIsMeetingActive(false)}
            onGoalComplete={onGoalComplete}
            onAwardBadge={onAwardBadge}
          />
        )}
      </AnimatePresence>

      {/* Member Detail Modal */}
      <AnimatePresence>
        {selectedMember && (
          <MemberDetailModal
            member={selectedMember}
            currencySymbol={currencySymbol}
            onClose={() => setSelectedMember(null)}
            onAwardBadge={(badge) => awardBadge(selectedMember.id, badge)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Meeting Modal
function MeetingModal({
  step,
  familyMembers,
  weeklyGoals,
  familyBalance,
  currencySymbol,
  onNext,
  onClose,
  onGoalComplete,
  onAwardBadge,
}: {
  step: string;
  familyMembers: FamilyMember[];
  weeklyGoals: WeeklyGoal[];
  familyBalance: number;
  currencySymbol: string;
  onNext: () => void;
  onClose: () => void;
  onGoalComplete?: (goalId: string) => void;
  onAwardBadge?: (memberId: string, badge: any) => void;
}) {
  const completedGoals = weeklyGoals.filter(g => g.status === 'completed').length;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="bg-gradient-to-r from-pink-500 to-rose-500 p-6 text-white">
          <h3 className="font-bold text-xl flex items-center gap-2">
            <Calendar size={24} />
            Friday Finance Meeting
          </h3>
          <p className="text-white/80 text-sm mt-1">Week of {new Date().toLocaleDateString()}</p>
        </div>

        <div className="p-6">
          {step === 'welcome' && (
            <div className="text-center py-6">
              <div className="text-6xl mb-4">👋</div>
              <h4 className="text-xl font-bold text-gray-900 mb-2">Welcome Family!</h4>
              <p className="text-gray-600 mb-6">Let's review this week's financial progress together.</p>
              
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-emerald-50 rounded-xl p-4">
                  <p className="text-2xl font-bold text-emerald-600">{currencySymbol}{familyBalance.toLocaleString()}</p>
                  <p className="text-xs text-emerald-700">Family Balance</p>
                </div>
                <div className="bg-pink-50 rounded-xl p-4">
                  <p className="text-2xl font-bold text-pink-600">{completedGoals}/{weeklyGoals.length}</p>
                  <p className="text-xs text-pink-700">Goals Completed</p>
                </div>
              </div>

              <div className="flex justify-center gap-2 mb-4">
                {familyMembers.map(member => (
                  <span key={member.id} className="text-3xl">{member.avatar}</span>
                ))}
              </div>
              <p className="text-sm text-gray-500">Everyone's here! Let's begin.</p>
            </div>
          )}

          {step === 'review' && (
            <div className="space-y-4">
              <h4 className="font-bold text-gray-900 flex items-center gap-2">
                <TrendingUp size={20} className="text-emerald-600" />
                This Week's Highlights
              </h4>
              
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-xl">
                  <CheckCircle2 size={20} className="text-emerald-600" />
                  <div>
                    <p className="font-semibold text-sm text-emerald-800">Family savings goal {completedGoals === weeklyGoals.length ? 'achieved!' : 'in progress'}</p>
                    <p className="text-xs text-emerald-600">{completedGoals} of {weeklyGoals.length} goals completed</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl">
                  <TrendingUp size={20} className="text-blue-600" />
                  <div>
                    <p className="font-semibold text-sm text-blue-800">Balance trending up</p>
                    <p className="text-xs text-blue-600">+{currencySymbol}{Math.floor(Math.random() * 500) + 100} this week</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 p-3 bg-amber-50 rounded-xl">
                  <Star size={20} className="text-amber-600" />
                  <div>
                    <p className="font-semibold text-sm text-amber-800">{familyMembers[0].name} earned most points!</p>
                    <p className="text-xs text-amber-600">{familyMembers[0].points} points this week</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 'goals' && (
            <div className="space-y-4">
              <h4 className="font-bold text-gray-900 flex items-center gap-2">
                <Target size={20} className="text-pink-600" />
                Weekly Goals Review
              </h4>
              
              <div className="space-y-3">
                {weeklyGoals.map(goal => (
                  <div key={goal.id} className="p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-semibold text-sm">{goal.title}</p>
                      {goal.status === 'completed' ? (
                        <CheckCircle2 size={18} className="text-emerald-500" />
                      ) : (
                        <button
                          onClick={() => onGoalComplete?.(goal.id)}
                          className="p-1 text-pink-500 hover:bg-pink-100 rounded-lg"
                        >
                          <Check size={18} />
                        </button>
                      )}
                    </div>
                    <div className="flex gap-1">
                      {goal.assignedTo.map(id => {
                        const member = familyMembers.find(m => m.id === id);
                        return <span key={id} className="text-lg">{member?.avatar}</span>;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 'badges' && (
            <div className="space-y-4">
              <h4 className="font-bold text-gray-900 flex items-center gap-2">
                <Award size={20} className="text-amber-600" />
                Award Badges
              </h4>
              <p className="text-sm text-gray-500">Recognize family members for their achievements!</p>
              
              <div className="space-y-4">
                {familyMembers.map(member => (
                  <div key={member.id} className="p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-2xl">{member.avatar}</span>
                      <div>
                        <p className="font-semibold">{member.name}</p>
                        <p className="text-xs text-gray-500">{member.points} points</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {BADGES.slice(0, 3).map(badge => (
                        <button
                          key={badge.id}
                          onClick={() => onAwardBadge?.(member.id, badge)}
                          className="px-2 py-1 bg-white rounded-lg text-xs font-medium border border-gray-200 hover:bg-amber-50 hover:border-amber-300 transition-colors flex items-center gap-1"
                        >
                          <span>{badge.icon}</span>
                          {badge.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 'complete' && (
            <div className="text-center py-6">
              <div className="text-6xl mb-4">🎉</div>
              <h4 className="text-xl font-bold text-gray-900 mb-2">Meeting Complete!</h4>
              <p className="text-gray-600 mb-6">Great job family! See you next Friday.</p>
              
              <div className="bg-gradient-to-r from-pink-50 to-rose-50 rounded-xl p-4 mb-6">
                <p className="font-semibold text-pink-800">This Week's Summary</p>
                <div className="grid grid-cols-3 gap-4 mt-3">
                  <div>
                    <p className="text-2xl font-bold text-pink-600">{completedGoals}</p>
                    <p className="text-xs text-pink-600">Goals Done</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-pink-600">{familyMembers.length}</p>
                    <p className="text-xs text-pink-600">Members</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-pink-600">{familyMembers.reduce((sum, m) => sum + m.badges.length, 0)}</p>
                    <p className="text-xs text-pink-600">Badges</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-gray-100 flex justify-between">
          <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors">
            Close
          </button>
          <button
            onClick={step === 'complete' ? onClose : onNext}
            className="px-6 py-2 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-xl font-bold flex items-center gap-2 hover:shadow-lg transition-all"
          >
            {step === 'complete' ? 'Done' : 'Continue'}
            <ChevronRight size={18} />
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// Member Detail Modal
function MemberDetailModal({
  member,
  currencySymbol,
  onClose,
  onAwardBadge,
}: {
  member: FamilyMember;
  currencySymbol: string;
  onClose: () => void;
  onAwardBadge: (badge: Badge) => void;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-white rounded-3xl shadow-2xl w-full max-w-sm p-6">
        <button onClick={onClose} className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
          <X size={20} />
        </button>

        <div className="text-center mb-6">
          <span className="text-6xl">{member.avatar}</span>
          <h3 className="text-xl font-bold mt-2">{member.name}</h3>
          <p className="text-sm text-gray-500 capitalize">{member.role}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-pink-50 rounded-xl p-3 text-center">
            <p className="text-2xl font-bold text-pink-600">{member.points}</p>
            <p className="text-xs text-pink-600">Points</p>
          </div>
          <div className="bg-amber-50 rounded-xl p-3 text-center">
            <p className="text-2xl font-bold text-amber-600">{member.badges.length}</p>
            <p className="text-xs text-amber-600">Badges</p>
          </div>
        </div>

        {member.badges.length > 0 && (
          <div className="mb-6">
            <p className="text-sm font-semibold text-gray-700 mb-2">Earned Badges</p>
            <div className="flex flex-wrap gap-2">
              {member.badges.map((badge, i) => (
                <div key={i} className="flex items-center gap-1 px-2 py-1 bg-amber-50 rounded-lg text-sm">
                  <span>{badge.icon}</span>
                  <span className="text-xs font-medium text-amber-800">{badge.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-sm font-semibold text-gray-700">Award New Badge</p>
          <div className="grid grid-cols-3 gap-2">
            {BADGES.slice(0, 6).map(badge => (
              <button
                key={badge.id}
                onClick={() => onAwardBadge(badge)}
                className="p-2 bg-gray-50 hover:bg-amber-50 rounded-xl text-center transition-colors"
              >
                <span className="text-xl">{badge.icon}</span>
                <p className="text-[10px] font-medium mt-1">{badge.name}</p>
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default FridayFinanceMeeting;