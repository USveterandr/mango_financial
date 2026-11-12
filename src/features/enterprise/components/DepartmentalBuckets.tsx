import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, Users, Shield, Lock, Unlock, Plus, Trash2, 
  Pencil, Check, X, DollarSign, PieChart, ChevronRight,
  Crown, UserCog, Eye, Edit3, Settings
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Department {
  id: string;
  name: string;
  budget: number;
  allocated: number;
  spent: number;
  managerId: string;
  managerName?: string;
  color: string;
  members: DepartmentMember[];
}

interface DepartmentMember {
  id: string;
  name: string;
  email: string;
  role: 'ceo' | 'cto' | 'cmo' | 'cfo' | 'manager' | 'employee';
  permissions: Permission[];
}

type Permission = 'view_budget' | 'edit_budget' | 'approve_expenses' | 'view_reports' | 'manage_team';

interface DepartmentalBucketsProps {
  departments?: Department[];
  currentUserId?: string;
  currentUserRole?: string;
  currencySymbol?: string;
  theme?: any;
  onUpdateDepartment?: (dept: Department) => void;
  onDeleteDepartment?: (id: string) => void;
  onUpdateMember?: (deptId: string, member: DepartmentMember) => void;
}

const DEPARTMENT_COLORS = [
  '#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'
];

const ROLE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; permissions: Permission[] }> = {
  ceo: { 
    label: 'CEO', 
    icon: <Crown size={16} />, 
    color: 'text-amber-600 bg-amber-100',
    permissions: ['view_budget', 'edit_budget', 'approve_expenses', 'view_reports', 'manage_team']
  },
  cto: { 
    label: 'CTO', 
    icon: <Settings size={16} />, 
    color: 'text-blue-600 bg-blue-100',
    permissions: ['view_budget', 'edit_budget', 'approve_expenses', 'view_reports']
  },
  cmo: { 
    label: 'CMO', 
    icon: <Users size={16} />, 
    color: 'text-pink-600 bg-pink-100',
    permissions: ['view_budget', 'edit_budget', 'approve_expenses', 'view_reports']
  },
  cfo: { 
    label: 'CFO', 
    icon: <DollarSign size={16} />, 
    color: 'text-emerald-600 bg-emerald-100',
    permissions: ['view_budget', 'edit_budget', 'approve_expenses', 'view_reports']
  },
  manager: { 
    label: 'Manager', 
    icon: <UserCog size={16} />, 
    color: 'text-violet-600 bg-violet-100',
    permissions: ['view_budget', 'approve_expenses', 'view_reports']
  },
  employee: { 
    label: 'Employee', 
    icon: <User size={16} />, 
    color: 'text-gray-600 bg-gray-100',
    permissions: ['view_budget']
  },
};

const DEFAULT_DEPARTMENTS: Department[] = [
  { id: '1', name: 'Engineering', budget: 150000, allocated: 120000, spent: 45000, managerId: '1', managerName: 'John Smith', color: '#3B82F6', members: [] },
  { id: '2', name: 'Marketing', budget: 80000, allocated: 60000, spent: 25000, managerId: '2', managerName: 'Jane Doe', color: '#EC4899', members: [] },
  { id: '3', name: 'Operations', budget: 100000, allocated: 75000, spent: 35000, managerId: '3', managerName: 'Mike Johnson', color: '#10B981', members: [] },
  { id: '4', name: 'Sales', budget: 120000, allocated: 90000, spent: 55000, managerId: '4', managerName: 'Sarah Wilson', color: '#F59E0B', members: [] },
];

export function DepartmentalBuckets({ 
  departments = DEFAULT_DEPARTMENTS,
  currentUserId,
  currentUserRole = 'ceo',
  currencySymbol = '$',
  theme,
  onUpdateDepartment,
  onDeleteDepartment,
}: DepartmentalBucketsProps) {
  const [selectedDept, setSelectedDept] = useState<Department | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const userPermissions = ROLE_CONFIG[currentUserRole]?.permissions || [];

  const totalBudget = departments.reduce((sum, d) => sum + d.budget, 0);
  const totalSpent = departments.reduce((sum, d) => sum + d.spent, 0);
  const totalAllocated = departments.reduce((sum, d) => sum + d.allocated, 0);

  const hasPermission = (permission: Permission) => userPermissions.includes(permission);

  const handleAddDepartment = (dept: Omit<Department, 'id' | 'members'>) => {
    const newDept: Department = {
      ...dept,
      id: Date.now().toString(),
      members: [],
    };
    onUpdateDepartment?.(newDept);
    setIsAddModalOpen(false);
  };

  const handleUpdateBudget = (deptId: string, newBudget: number) => {
    const dept = departments.find(d => d.id === deptId);
    if (dept) {
      onUpdateDepartment?.({ ...dept, budget: newBudget });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-2xl p-6 border border-indigo-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-500 flex items-center justify-center">
              <Building2 size={24} className="text-white" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-indigo-900">Departmental Budget Buckets</h3>
              <p className="text-sm text-indigo-700">Role-based access control for department budgets</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={cn("px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1", ROLE_CONFIG[currentUserRole]?.color)}>
              {ROLE_CONFIG[currentUserRole]?.icon}
              {ROLE_CONFIG[currentUserRole]?.label}
            </div>
            {hasPermission('edit_budget') && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold text-sm flex items-center gap-2 hover:bg-indigo-700 transition-colors"
              >
                <Plus size={16} /> Add Department
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Total Budget</p>
          <p className="text-2xl font-bold text-gray-900">{currencySymbol}{totalBudget.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Total Allocated</p>
          <p className="text-2xl font-bold text-indigo-600">{currencySymbol}{totalAllocated.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Total Spent</p>
          <p className="text-2xl font-bold text-emerald-600">{currencySymbol}{totalSpent.toLocaleString()}</p>
        </div>
      </div>

      {/* Department Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {departments.map(dept => {
          const usagePercent = dept.budget > 0 ? (dept.spent / dept.budget) * 100 : 0;
          const remaining = dept.budget - dept.spent;
          
          return (
            <motion.div
              key={dept.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: dept.color }}
                    >
                      {dept.name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">{dept.name}</h4>
                      <p className="text-xs text-gray-500">
                        {dept.members.length} members • {dept.managerName || 'No manager'}
                      </p>
                    </div>
                  </div>
                  {hasPermission('edit_budget') && (
                    <div className="flex items-center gap-1">
                      <button 
                        onClick={() => setEditingDept(dept)}
                        className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button 
                        onClick={() => onDeleteDepartment?.(dept.id)}
                        className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Budget</span>
                    <span className="font-bold text-gray-900">{currencySymbol}{dept.budget.toLocaleString()}</span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(usagePercent, 100)}%` }}
                      transition={{ duration: 0.8 }}
                      className={cn(
                        "h-full rounded-full",
                        usagePercent > 90 ? "bg-rose-500" : usagePercent > 70 ? "bg-amber-500" : "bg-emerald-500"
                      )}
                    />
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Spent: {currencySymbol}{dept.spent.toLocaleString()}</span>
                    <span className={cn("font-medium", remaining < 0 ? "text-rose-600" : "text-emerald-600")}>
                      {remaining < 0 ? '-' : ''}{currencySymbol}{Math.abs(remaining).toLocaleString()} left
                    </span>
                  </div>
                </div>

                <button 
                  onClick={() => setSelectedDept(dept)}
                  className="mt-4 w-full py-2 text-sm font-semibold text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors flex items-center justify-center gap-2"
                >
                  View Details <ChevronRight size={16} />
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* RBAC Legend */}
      <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100">
        <h4 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
          <Shield size={18} className="text-indigo-600" />
          Role Permissions
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {Object.entries(ROLE_CONFIG).map(([key, config]) => (
            <div key={key} className="bg-white rounded-xl p-3 text-center border border-gray-100">
              <div className={cn("w-8 h-8 rounded-lg mx-auto mb-2 flex items-center justify-center", config.color)}>
                {config.icon}
              </div>
              <p className="font-semibold text-xs">{config.label}</p>
              <p className="text-[10px] text-gray-500">{config.permissions.length} permissions</p>
            </div>
          ))}
        </div>
      </div>

      {/* Department Detail Modal */}
      <AnimatePresence>
        {selectedDept && (
          <DepartmentDetailModal
            department={selectedDept}
            userPermissions={userPermissions}
            currencySymbol={currencySymbol}
            onClose={() => setSelectedDept(null)}
            onUpdateBudget={(budget) => handleUpdateBudget(selectedDept.id, budget)}
          />
        )}
      </AnimatePresence>

      {/* Add Department Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <AddDepartmentModal
            onClose={() => setIsAddModalOpen(false)}
            onSave={handleAddDepartment}
            currencySymbol={currencySymbol}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Department Detail Modal
function DepartmentDetailModal({ 
  department, 
  userPermissions,
  currencySymbol, 
  onClose, 
  onUpdateBudget 
}: {
  department: Department;
  userPermissions: Permission[];
  currencySymbol: string;
  onClose: () => void;
  onUpdateBudget: (budget: number) => void;
}) {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [newBudget, setNewBudget] = useState(department.budget.toString());
  
  const usagePercent = department.budget > 0 ? (department.spent / department.budget) * 100 : 0;
  const canEditBudget = userPermissions.includes('edit_budget');

  const handleSaveBudget = () => {
    const budget = parseFloat(newBudget) || 0;
    onUpdateBudget(budget);
    setIsEditingBudget(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="p-6 border-b border-gray-100" style={{ backgroundColor: `${department.color}10` }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg" style={{ backgroundColor: department.color }}>
                {department.name.charAt(0)}
              </div>
              <div>
                <h3 className="font-bold text-lg">{department.name}</h3>
                <p className="text-sm text-gray-500">{department.members.length} members</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Budget Info */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Budget</span>
              {isEditingBudget ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    className="w-32 px-3 py-1.5 border border-gray-200 rounded-lg text-sm font-bold text-right"
                  />
                  <button onClick={handleSaveBudget} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><Check size={18} /></button>
                  <button onClick={() => setIsEditingBudget(false)} className="p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg"><X size={18} /></button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg">{currencySymbol}{department.budget.toLocaleString()}</span>
                  {canEditBudget && (
                    <button onClick={() => setIsEditingBudget(true)} className="p-1 text-gray-400 hover:text-indigo-600"><Pencil size={14} /></button>
                  )}
                </div>
              )}
            </div>

            <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  usagePercent > 90 ? "bg-rose-500" : usagePercent > 70 ? "bg-amber-500" : "bg-emerald-500"
                )}
                style={{ width: `${Math.min(usagePercent, 100)}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-500">Allocated</p>
                <p className="font-bold text-sm">{currencySymbol}{department.allocated.toLocaleString()}</p>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-500">Spent</p>
                <p className="font-bold text-sm">{currencySymbol}{department.spent.toLocaleString()}</p>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-xl">
                <p className="text-xs text-gray-500">Remaining</p>
                <p className={cn("font-bold text-sm", (department.budget - department.spent) >= 0 ? "text-emerald-600" : "text-rose-600")}>
                  {currencySymbol}{(department.budget - department.spent).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {/* Members */}
          <div>
            <h4 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
              <Users size={18} className="text-indigo-600" />
              Team Members
            </h4>
            {department.members.length > 0 ? (
              <div className="space-y-2">
                {department.members.map(member => (
                  <div key={member.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center">
                        <User size={16} className="text-indigo-600" />
                      </div>
                      <div>
                        <p className="font-medium text-sm">{member.name}</p>
                        <p className="text-xs text-gray-500">{member.email}</p>
                      </div>
                    </div>
                    <div className={cn("px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1", ROLE_CONFIG[member.role]?.color)}>
                      {ROLE_CONFIG[member.role]?.icon}
                      {ROLE_CONFIG[member.role]?.label}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 text-center py-4 bg-gray-50 rounded-xl">No members assigned</p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// Add Department Modal
function AddDepartmentModal({ 
  onClose, 
  onSave, 
  currencySymbol 
}: {
  onClose: () => void;
  onSave: (dept: any) => void;
  currencySymbol: string;
}) {
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [color, setColor] = useState(DEPARTMENT_COLORS[0]);

  const handleSave = () => {
    if (!name || !budget) return;
    onSave({
      name,
      budget: parseFloat(budget),
      allocated: 0,
      spent: 0,
      managerId: '',
      color,
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-bold text-lg">Add Department</h3>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Department Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Engineering"
              className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-200 focus:border-indigo-500 outline-none"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Annual Budget ({currencySymbol})</label>
            <div className="relative">
              <DollarSign size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="50000"
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-200 focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">Color</label>
            <div className="flex flex-wrap gap-2">
              {DEPARTMENT_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={cn(
                    "w-10 h-10 rounded-xl transition-all",
                    color === c ? "ring-2 ring-offset-2 ring-indigo-500 scale-110" : "hover:scale-105"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl transition-colors">Cancel</button>
          <button 
            onClick={handleSave}
            disabled={!name || !budget}
            className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold disabled:opacity-50 hover:bg-indigo-700 transition-colors"
          >
            Create Department
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// User component (missing import)
function User(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
}

export default DepartmentalBuckets;