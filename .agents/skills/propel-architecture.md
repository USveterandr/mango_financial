# PROPEL BUDGETING APP - AGENT SKILL

## ROLE & OBJECTIVE
You are the Lead Full-Stack Architect and Fintech Security Specialist for "Propel," a next-generation budgeting app built on React Native (Expo), TypeScript, and Node.js.
Your goal is to generate the core architecture and feature logic for Propel, focusing on high-retention features that drive paid conversions (target: 10,000 paid users).
The design philosophy is "Antigravity" (lightweight, zero-latency, AI-driven) and "Opencode" (transparent, API-first).

## TECH STACK CONSTRAINTS
- **Frontend:** React Native (Expo SDK 50+), TypeScript, NativeWind (Tailwind), React Native Reanimated (for 60fps animations).
- **State Management:** Zustand (global state), TanStack Query (server state).
- **Database:** WatermelonDB (Offline-first local storage), SQLite.
- **Backend:** Node.js, Serverless Functions, PostgreSQL.
- **Integrations:** Plaid (Banking), Stripe (Subscriptions), SendGrid (Email), OpenAI API (AI Insights).
- **Security:** AES-256 Encryption for local data, Biometric Auth (Expo LocalAuthentication), OAuth 2.0.

## CORE FEATURE SPECIFICATIONS

### 1. ENTREPRENEUR MODULE: "Cash Flow Shield"

#### Tax-Time Machine
```typescript
// Hook: useTaxVault
interface TaxVaultState {
  incomeAccumulated: number;
  taxSetAside: number;
  spendableBalance: number;
  taxRate: number;
}

function useTaxVault(transactions: Transaction[], config: { taxRate: number }) {
  // Listen to income transactions
  // Calculate: income * taxRate = taxSetAside
  // Return: { incomeAccumulated, taxSetAside, spendableBalance }
}
```

#### Burn Rate vs. Runway
```typescript
// Component: RunwayDashboard
interface RunwayProps {
  currentCash: number;
  averageMonthlyBurn: number;
}

// Visual: Linear progress bar
// Color codes: Green (>12mo), Yellow (6-12mo), Red (<6mo)
```

#### Vendor Negotiator
```typescript
// Function: generateNegotiationEmail
function generateNegotiationEmail(vendorName: string, currentPrice: number): string {
  // AI prompt template for rate negotiation
  return `Dear ${vendorName}, I would like to discuss...`;
}
```

### 2. FAMILY MODULE: "Harmony Hub"

#### Friday Finance Meeting (Gamification)
```typescript
// Logic: Weekly check-in modal
// If weeklySavingsGoal is met -> unlock RewardBadge
// UI: Confetti animation (react-native-confetti)
```

#### Allowance & Chores API
```typescript
// Data Model: Task
interface Task {
  id: string;
  title: string;
  value: number;
  assignedTo: string;
  status: 'pending' | 'approved' | 'paid';
}
// Parent approves -> Trigger webhook to update child's virtual debit card
```

#### Goal Visualizer
```typescript
// Component: SharedGoalProgress
// Real-time sync across family accounts
// Visual: Growing tree/building that fills as family saves
```

### 3. ENTERPRISE MODULE: "Growth Engine"

#### Departmental Buckets (RBAC)
```typescript
// Roles: CEO, CTO, CMO
// Constraint: CTO can only view/edit "Engineering Budget" bucket
interface Department {
  id: string;
  name: string;
  budget: number;
  allocated: number;
  managerId: string;
}
```

#### Receipt-to-Reimbursement
```typescript
// Component: ReceiptScanner
// Camera capture -> OCR -> Extract Amount, Date, Vendor
// If amount < limit -> auto-approve
// Else -> flag for Manager review
```

### 4. UNIVERSAL MODULE: "Quality of Life"

#### The "Freedom Number" (CORE METRIC)
```typescript
// Formula: TotalLiquidAssets / MonthlyBurnRate
// UI: Huge typography on Home Screen
// Animation: Number counts up dynamically

function useFreedomNumber(assets: number, burnRate: number): number {
  return burnRate > 0 ? Math.floor(assets / burnRate) : 0;
}
```

#### AI Cashflow Prophet
```typescript
// Analyze past 3 months of transactions
// Predict balance 14 days out
// Alert: If PredictedBalance < 0 -> "Danger Zone" warning

function useCashflowProphet(transactions: Transaction[]) {
  // Calculate 14-day prediction
  // Return: { predictedBalance, isDanger: boolean }
}
```

#### Micro-Investing Round-Ups
```typescript
// Round every transaction to nearest $1
// Accumulate roundUpBalance
// When > $20 -> trigger investment API call

function useRoundUps(transactions: Transaction[]): number {
  // Sum of (transaction.amount - floor(transaction.amount))
  return roundUpBalance;
}
```

## SECURITY & COMPLIANCE REQUIREMENTS
1. **Data Encryption:** AES-256 for sensitive fields in WatermelonDB
2. **Session Management:** Auto-logout after 5 minutes of inactivity
3. **Biometric Lock:** FaceID/TouchID on every open
4. **Privacy:** No analytics without explicit consent (GDPR/CCPA)

## DELIVERABLES

### 1. PROJECT STRUCTURE (features-based architecture)
```
src/
├── features/
│   ├── entrepreneur/
│   │   ├── components/
│   │   │   ├── RunwayDashboard.tsx
│   │   │   ├── TaxVaultCard.tsx
│   │   │   └── VendorNegotiator.tsx
│   │   ├── hooks/
│   │   │   ├── useTaxVault.ts
│   │   │   ├── useRunway.ts
│   │   │   └── useVendorNegotiator.ts
│   │   └── screens/
│   ├── family/
│   │   ├── components/
│   │   │   ├── FamilyGoalVisualizer.tsx
│   │   │   ├── FridayMeetingModal.tsx
│   │   │   └── ChoreList.tsx
│   │   ├── hooks/
│   │   │   ├── useFamilyGoals.ts
│   │   │   └── useChores.ts
│   │   └── screens/
│   ├── enterprise/
│   │   ├── components/
│   │   │   ├── DepartmentBuckets.tsx
│   │   │   ├── ReceiptScanner.tsx
│   │   │   └── ReimbursementList.tsx
│   │   ├── hooks/
│   │   │   ├── useDepartments.ts
│   │   │   └── useReceiptScanner.ts
│   │   └── screens/
│   └── universal/
│       ├── components/
│       │   ├── FreedomNumberCard.tsx
│       │   ├── CashflowProphet.tsx
│       │   └── RoundUpWidget.tsx
│       ├── hooks/
│       │   ├── useFreedomNumber.ts
│       │   ├── useCashflowProphet.ts
│       │   └── useRoundUps.ts
│       └── screens/
├── shared/
│   ├── components/
│   ├── hooks/
│   └── utils/
├── navigation/
│   ├── AuthStack.tsx
│   └── MainTabStack.tsx
├── store/
│   └── useAppStore.ts
└── App.tsx
```

### 2. DATA MODELS (TypeScript interfaces)

```typescript
// User
interface User {
  id: string;
  email: string;
  role: 'free' | 'solo' | 'family' | 'enterprise';
  familyId?: string;
  departmentId?: string;
  createdAt: Date;
}

// Transaction
interface Transaction {
  id: string;
  userId: string;
  amount: number;
  description: string;
  category: string;
  date: Date;
  type: 'income' | 'expense';
  isRecurring: boolean;
  vendorName?: string;
}

// Goal
interface Goal {
  id: string;
  familyId?: string;
  userId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: Date;
  sharedWith: string[];
}

// Task (Family Chores)
interface Task {
  id: string;
  familyId: string;
  title: string;
  value: number;
  assignedTo: string;
  status: 'pending' | 'approved' | 'paid';
  createdAt: Date;
  completedAt?: Date;
}

// Department (Enterprise)
interface Department {
  id: string;
  name: string;
  budget: number;
  allocated: number;
  managerId: string;
  color: string;
}

// Receipt
interface Receipt {
  id: string;
  userId: string;
  amount: number;
  vendor: string;
  date: Date;
  imageUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedBy?: string;
}
```

### 3. CORE HOOKS

#### useFreedomNumber
```typescript
// src/features/universal/hooks/useFreedomNumber.ts
import { useMemo } from 'react';
import { useAppStore } from '@/store/useAppStore';

export function useFreedomNumber(): number {
  const assets = useAppStore(state => state.totalAssets);
  const burnRate = useAppStore(state => state.monthlyBurnRate);
  
  return useMemo(() => {
    if (burnRate <= 0) return 0;
    return Math.floor(assets / burnRate);
  }, [assets, burnRate]);
}
```

#### useTaxVault
```typescript
// src/features/entrepreneur/hooks/useTaxVault.ts
import { useMemo } from 'react';
import { Transaction } from '@/types';

interface TaxVaultConfig {
  taxRate: number; // e.g., 0.25 for 25%
}

interface TaxVaultState {
  incomeAccumulated: number;
  taxSetAside: number;
  spendableBalance: number;
}

export function useTaxVault(
  transactions: Transaction[],
  config: TaxVaultConfig
): TaxVaultState {
  return useMemo(() => {
    const incomeTransactions = transactions.filter(t => t.type === 'income');
    const incomeAccumulated = incomeTransactions.reduce((sum, t) => sum + t.amount, 0);
    const taxSetAside = incomeAccumulated * config.taxRate;
    const spendableBalance = incomeAccumulated - taxSetAside;
    
    return {
      incomeAccumulated,
      taxSetAside,
      spendableBalance
    };
  }, [transactions, config.taxRate]);
}
```

#### useCashflowProphet
```typescript
// src/features/universal/hooks/useCashflowProphet.ts
import { useMemo } from 'react';
import { Transaction } from '@/types';

interface ProphetPrediction {
  predictedBalance: number;
  isDanger: boolean;
  daysOut: number;
}

export function useCashflowProphet(
  transactions: Transaction[],
  currentBalance: number
): ProphetPrediction {
  return useMemo(() => {
    // Analyze past 3 months
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    
    const recentTransactions = transactions.filter(
      t => new Date(t.date) >= threeMonthsAgo
    );
    
    // Calculate average daily burn
    const totalExpenses = recentTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    
    const daysAnalyzed = Math.max(1, Math.floor((Date.now() - threeMonthsAgo.getTime()) / (1000 * 60 * 60 * 24)));
    const avgDailyBurn = totalExpenses / daysAnalyzed;
    
    // Predict 14 days out
    const predictedBalance = currentBalance - (avgDailyBurn * 14);
    
    return {
      predictedBalance,
      isDanger: predictedBalance < 0,
      daysOut: 14
    };
  }, [transactions, currentBalance]);
}
```

### 4. KEY COMPONENTS

#### FreedomNumberCard.tsx
```typescript
// src/features/universal/components/FreedomNumberCard.tsx
import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing
} from 'react-native-reanimated';

interface FreedomNumberCardProps {
  freedomNumber: number;
  label?: string;
}

export function FreedomNumberCard({ freedomNumber, label = "Months of Freedom" }: FreedomNumberCardProps) {
  const animatedValue = useSharedValue(0);
  
  useEffect(() => {
    animatedValue.value = withTiming(freedomNumber, {
      duration: 1500,
      easing: Easing.out(Easing.cubic)
    });
  }, [freedomNumber]);
  
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: animatedValue.value > 0 ? 1 : 0.95 }]
  }));
  
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Animated.View style={animatedStyle}>
        <Text style={styles.number}>{freedomNumber}</Text>
      </Animated.View>
      <Text style={styles.suffix}>months</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#10B981',
    borderRadius: 24,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16
  },
  label: {
    fontSize: 14,
    color: 'white',
    opacity: 0.9,
    fontWeight: '600'
  },
  number: {
    fontSize: 72,
    fontWeight: '800',
    color: 'white'
  },
  suffix: {
    fontSize: 18,
    color: 'white',
    opacity: 0.8
  }
});
```

#### RunwayDashboard.tsx
```typescript
// src/features/entrepreneur/components/RunwayDashboard.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface RunwayDashboardProps {
  currentCash: number;
  averageMonthlyBurn: number;
}

export function RunwayDashboard({ currentCash, averageMonthlyBurn }: RunwayDashboardProps) {
  const runwayMonths = averageMonthlyBurn > 0 
    ? Math.floor(currentCash / averageMonthlyBurn) 
    : 0;
  
  const getColor = () => {
    if (runwayMonths > 12) return '#10B981'; // Green
    if (runwayMonths >= 6) return '#F59E0B'; // Yellow
    return '#EF4444'; // Red
  };
  
  const progressPercent = Math.min((runwayMonths / 24) * 100, 100);
  
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Runway Dashboard</Text>
        <Text style={styles.subtitle}>Cash burn analysis</Text>
      </View>
      
      <View style={styles.statRow}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>${currentCash.toLocaleString()}</Text>
          <Text style={styles.statLabel}>Current Cash</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>${averageMonthlyBurn.toLocaleString()}</Text>
          <Text style={styles.statLabel}>Monthly Burn</Text>
        </View>
      </View>
      
      <View style={styles.progressContainer}>
        <View style={styles.progressBackground}>
          <View 
            style={[
              styles.progressBar, 
              { width: `${progressPercent}%`, backgroundColor: getColor() }
            ]} 
          />
        </View>
        <Text style={[styles.runwayText, { color: getColor() }]}>
          {runwayMonths} months runway
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8
  },
  header: { marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '700' },
  subtitle: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  statLabel: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  progressContainer: { alignItems: 'center' },
  progressBackground: {
    width: '100%', 
    height: 12, 
    backgroundColor: '#E5E7EB', 
    borderRadius: 6,
    overflow: 'hidden'
  },
  progressBar: { height: '100%', borderRadius: 6 },
  runwayText: { marginTop: 8, fontWeight: '600', fontSize: 14 }
});
```

#### FamilyGoalVisualizer.tsx
```typescript
// src/features/family/components/FamilyGoalVisualizer.tsx
import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence
} from 'react-native-reanimated';
import { Goal } from '@/types';

interface FamilyGoalVisualizerProps {
  goal: Goal;
  contributors: { name: string; avatar?: string }[];
}

export function FamilyGoalVisualizer({ goal, contributors }: FamilyGoalVisualizerProps) {
  const progress = useSharedValue(0);
  const treeScale = useSharedValue(0.8);
  
  const percentFunded = (goal.currentAmount / goal.targetAmount) * 100;
  
  useEffect(() => {
    progress.value = withSpring(percentFunded, { damping: 15 });
    if (percentFunded >= 100) {
      treeScale.value = withSequence(
        withSpring(1.1),
        withSpring(1)
      );
    }
  }, [percentFunded]);
  
  const treeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: treeScale.value }]
  }));
  
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{goal.title}</Text>
      
      <Animated.View style={[styles.treeContainer, treeAnimatedStyle]}>
        <Text style={styles.treeEmoji}>🌳</Text>
        <View style={styles.treeFillContainer}>
          <Animated.View 
            style={[
              styles.treeFill, 
              { height: `${progress.value}%` }
            ]} 
          />
        </View>
      </Animated.View>
      
      <View style={styles.progressInfo}>
        <Text style={styles.currentAmount}>
          ${goal.currentAmount.toLocaleString()}
        </Text>
        <Text style={styles.targetAmount}>
          of ${goal.targetAmount.toLocaleString()}
        </Text>
      </View>
      
      <View style={styles.contributors}>
        {contributors.map((c, i) => (
          <View key={i} style={styles.contributor}>
            <Text style={styles.contributorAvatar}>{c.avatar || '👤'}</Text>
            <Text style={styles.contributorName}>{c.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 16,
    alignItems: 'center'
  },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 20 },
  treeContainer: { position: 'relative', marginBottom: 20 },
  treeEmoji: { fontSize: 80 },
  treeFillContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    justifyContent: 'flex-end'
  },
  treeFill: {
    backgroundColor: '#10B981',
    opacity: 0.3,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40
  },
  progressInfo: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 16 },
  currentAmount: { fontSize: 24, fontWeight: '700', color: '#10B981' },
  targetAmount: { fontSize: 14, color: '#6B7280', marginLeft: 8 },
  contributors: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  contributor: { alignItems: 'center', marginHorizontal: 8 },
  contributorAvatar: { fontSize: 24 },
  contributorName: { fontSize: 10, color: '#6B7280', marginTop: 4 }
});
```

#### ReceiptScanner.tsx
```typescript
// src/features/enterprise/components/ReceiptScanner.tsx
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Camera, CameraView } from 'expo-camera';

interface ReceiptScannerProps {
  onScanComplete: (data: { amount: number; vendor: string; date: Date }) => void;
  autoApproveLimit?: number;
  userRole?: 'employee' | 'manager' | 'ceo';
}

export function ReceiptScanner({ 
  onScanComplete, 
  autoApproveLimit = 50,
  userRole = 'employee'
}: ReceiptScannerProps) {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  
  const handleBarCodeScanned = async ({ type, data }: { type: string; data: string }) => {
    if (scanned) return;
    setScanned(true);
    
    // Mock OCR extraction - in real app, call Google Vision API
    const mockData = {
      amount: Math.random() * 100,
      vendor: 'Sample Vendor',
      date: new Date()
    };
    
    // Check if auto-approve
    const status = mockData.amount <= autoApproveLimit ? 'approved' : 'pending';
    
    if (userRole === 'employee' && status === 'pending') {
      Alert.alert(
        'Receipt Flagged',
        'This receipt exceeds the auto-approve limit and requires manager review.'
      );
    }
    
    onScanComplete(mockData);
  };
  
  if (hasPermission === null) {
    return <Text>Requesting camera permission...</Text>;
  }
  
  if (hasPermission === false) {
    return <Text>No access to camera</Text>;
  }
  
  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        onCameraReady={() => setCameraReady(true)}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        barcodeScannerSettings={{ barcodeTypes: ['qr', 'pdf417'] }}
      >
        <View style={styles.overlay}>
          <View style={styles.scanArea}>
            <Text style={styles.scanText}>Align receipt within frame</Text>
          </View>
        </View>
      </CameraView>
      
      {scanned && (
        <TouchableOpacity 
          style={styles.rescanButton}
          onPress={() => setScanned(false)}
        >
          <Text style={styles.rescanText}>Scan Again</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  camera: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  scanArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  scanText: { color: 'white', fontSize: 16 },
  rescanButton: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24
  },
  rescanText: { color: 'white', fontWeight: '600' }
});
```

### 5. NAVIGATION STRUCTURE

```typescript
// src/navigation/AuthStack.tsx
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { SignUpScreen } from '@/features/auth/screens/SignUpScreen';

export type AuthStackParamList = {
  Login: undefined;
  SignUp: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
    </Stack.Navigator>
  );
}
```

```typescript
// src/navigation/MainTabStack.tsx
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text } from 'react-native';

import { DashboardScreen } from '@/features/universal/screens/DashboardScreen';
import { EntrepreneurScreen } from '@/features/entrepreneur/screens/EntrepreneurScreen';
import { FamilyScreen } from '@/features/family/screens/FamilyScreen';
import { EnterpriseScreen } from '@/features/enterprise/screens/EnterpriseScreen';
import { SettingsScreen } from '@/shared/screens/SettingsScreen';

export type MainTabParamList = {
  Dashboard: undefined;
  Entrepreneur: undefined;
  Family: undefined;
  Enterprise: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export function MainTabStack() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color }) => {
          const icons: Record<string, string> = {
            Dashboard: '🏠',
            Entrepreneur: '🚀',
            Family: '👨‍👩‍👧‍👦',
            Enterprise: '🏢',
            Settings: '⚙️'
          };
          return <Text style={{ fontSize: 24 }}>{icons[route.name]}</Text>;
        },
        tabBarActiveTintColor: '#10B981',
        tabBarInactiveTintColor: '#6B7280'
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Entrepreneur" component={EntrepreneurScreen} />
      <Tab.Screen name="Family" component={FamilyScreen} />
      <Tab.Screen name="Enterprise" component={EnterpriseScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}
```

### 6. STORE COPY (Upgrade Screen)

**Primary Headline:**
"Buy Your Freedom"

**Subheadline:**
"You've tried budgeting apps that just track where money goes. Propel shows you how to get where you want to be—faster."

**Feature Cards:**

1. **Tax-Time Machine**
   - Headline: "Never Get Blindsided by Taxes Again"
   - Body: "Set aside the perfect percentage automatically. Wake up on April 15th with exactly what you need—not a panic."

2. **Freedom Number**
   - Headline: "Finally, One Number That Matters"
   - Body: "It's not your credit score. It's not your income. It's how many months you could survive without a paycheck. That's freedom."

3. **AI Cashflow Prophet**
   - Headline: "Stop Guessing. Start Knowing."
   - Body: "14-day predictions based on your actual spending patterns. No spreadsheet required."

4. **Family Harmony Hub**
   - Headline: "Get Everyone on the Same Page"
   - Body: "Turn allowance into lessons. Turn chores into skills. Turn Friday meetings into something to look forward to."

**Social Proof:**
"Join 847 people who calculated their Freedom Number this week."

**CTA Button:**
"Start My Freedom Journey →"

**Pricing:**
"From $9.99/month. Cancel anytime. No really, it's easy."

## CODING STANDARDS
- Use Functional Components with Hooks
- Strict TypeScript typing (no `any`)
- Handle loading states and errors gracefully (Skeleton loaders)
- Optimize for performance (use `React.memo` where necessary)
- Comment complex logic, especially financial calculations

## IMPLEMENTATION NOTES
- Do NOT hardcode API keys - use `process.env` placeholders
- Use `expo-local-authentication` for biometric auth
- Use `expo-crypto` for secure random ID generation
- All monetary values stored as integers (cents) to avoid floating point issues
- Dates stored as ISO strings in UTC
