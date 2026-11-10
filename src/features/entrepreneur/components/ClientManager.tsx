import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { UserPlus, Trash2, X, Check, Mail, Phone, MapPin } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Client } from '../../../invoicing';
import * as db from '../../../lib/db';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ClientManagerProps {
  userId: string;
  clients: Client[];
  onClientsUpdated: () => void;
  theme: any;
  t: any;
}

export function ClientManager({ userId, clients, onClientsUpdated, theme, t }: ClientManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newClient, setNewClient] = useState<Partial<Client>>({ name: '', email: '' });
  const [isLoading, setIsLoading] = useState(false);

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClient.name || !newClient.email) return;

    setIsLoading(true);
    try {
      await db.insertClient({
        user_id: userId,
        name: newClient.name,
        email: newClient.email,
        phone: newClient.phone,
        address_line1: newClient.address_line1,
      });
      setNewClient({ name: '', email: '' });
      setIsAdding(false);
      onClientsUpdated();
    } catch (error) {
      console.error("Failed to add client:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteClient = async (id: string) => {
    if (window.confirm("Are you sure you want to remove this client?")) {
      await db.deleteClient(id);
      onClientsUpdated();
    }
  };

  return (
    <div className="space-y-6 p-2">
      <div className="flex items-center justify-between">
        <h3 className="font-black text-gray-900 dark:text-white flex items-center gap-2">
          <Mail size={20} className={theme.text} />
          Your Clients
        </h3>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className={cn("p-2 rounded-xl transition-all", isAdding ? "bg-gray-100 text-gray-500" : cn(theme.bg, theme.text))}
        >
          {isAdding ? <X size={18} /> : <UserPlus size={18} />}
        </button>
      </div>

      <AnimatePresence>
        {isAdding && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleAddClient}
            className="bg-gray-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-gray-100 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                placeholder="Client Name"
                value={newClient.name}
                onChange={e => setNewClient({ ...newClient, name: e.target.value })}
                className="px-4 py-2 bg-white dark:bg-slate-800 rounded-xl border-none text-sm font-bold"
                required
              />
              <input
                type="email"
                placeholder="Email Address"
                value={newClient.email}
                onChange={e => setNewClient({ ...newClient, email: e.target.value })}
                className="px-4 py-2 bg-white dark:bg-slate-800 rounded-xl border-none text-sm font-bold"
                required
              />
            </div>
            <div className="flex gap-2">
              <input
                placeholder="Phone (Optional)"
                value={newClient.phone}
                onChange={e => setNewClient({ ...newClient, phone: e.target.value })}
                className="flex-1 px-4 py-2 bg-white dark:bg-slate-800 rounded-xl border-none text-sm font-bold"
              />
              <button
                type="submit"
                disabled={isLoading}
                className={cn("px-6 py-2 text-white font-black rounded-xl shadow-lg transition-all", theme.primary)}
              >
                {isLoading ? "..." : "Add"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {clients.map(client => (
          <motion.div
            key={client.id}
            layout
            className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-start justify-between group"
          >
            <div className="space-y-1">
              <p className="font-black text-gray-900 dark:text-white text-sm">{client.name}</p>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-400 flex items-center gap-1">
                  <Mail size={10} /> {client.email}
                </p>
                {client.phone && (
                  <p className="text-[10px] text-gray-400 flex items-center gap-1">
                    <Phone size={10} /> {client.phone}
                  </p>
                )}
                {client.address_line1 && (
                  <p className="text-[10px] text-gray-400 flex items-center gap-1">
                    <MapPin size={10} /> {client.address_line1}
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={() => handleDeleteClient(client.id)}
              className="p-2 text-gray-200 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"
            >
              <Trash2 size={14} />
            </button>
          </motion.div>
        ))}
      </div>
    </div>
  );
}