import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, where, limit } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { DBSchema, DBUser, DBWallet, DBCategory, DBExpense, DBIncome, DBBudget, DBSubscription, DBPayment, DBOCRReceipt } from '../src/types.js';

const firebaseConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
const app = initializeApp(firebaseConfig);
export const firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const DEFAULT_CATEGORIES: DBCategory[] = [
  { id: 'cat_food', name: 'Food & Drinks', emoji: '🍽' },
  { id: 'cat_transport', name: 'Transport', emoji: '🚗' },
  { id: 'cat_shopping', name: 'Shopping', emoji: '🛍' },
  { id: 'cat_fuel', name: 'Fuel & Auto', emoji: '⛽' },
  { id: 'cat_bills', name: 'Bills & Utilities', emoji: '📱' },
  { id: 'cat_entertainment', name: 'Entertainment', emoji: '🎮' },
  { id: 'cat_others', name: 'Others', emoji: '💵' },
];

export class Database {
  async getUsers(): Promise<DBUser[]> {
    const snap = await getDocs(collection(firestore, 'users'));
    return snap.docs.map(d => d.data() as DBUser);
  }

  async getUser(id: string): Promise<DBUser | undefined> {
    const cleanId = id.trim().startsWith('@') ? id.trim().substring(1) : id.trim();
    const isAdminId = ['husman', 'husmanbell'].includes(cleanId.toLowerCase());

    if (isAdminId) {
      const targetId = cleanId;
      // 1. Clear out any duplicate/legacy visitor profiles
      try {
        const dupQuery = await getDocs(query(collection(firestore, 'users'), where('telegram_id', '==', targetId)));
        for (const d of dupQuery.docs) {
          if (d.id !== targetId) {
            await deleteDoc(d.ref);
          }
        }
      } catch (err) {
        console.error('Failed to clean up duplicate admin accounts:', err);
      }

      // 2. Load or bootstrap the clean admin profile
      const adminDocRef = doc(firestore, 'users', targetId);
      const byId = await getDoc(adminDocRef);
      if (byId.exists()) {
        const uData = byId.data() as DBUser;
        if (uData.plan !== 'Business' || uData.first_name !== 'Admin' || uData.username !== 'husmanbell') {
          const updated = {
            ...uData,
            plan: 'Business' as const,
            first_name: 'Admin',
            username: 'husmanbell',
            telegram_id: targetId
          };
          await setDoc(adminDocRef, updated);
          return updated;
        }
        return uData;
      } else {
        const newAdmin: DBUser = {
          id: targetId,
          telegram_id: targetId,
          username: 'husmanbell',
          first_name: 'Admin',
          plan: 'Business',
          currency: 'NGN',
          timezone: 'GMT+1',
          created_at: new Date().toISOString(),
        };
        await setDoc(adminDocRef, newAdmin);
        // Create default admin wallets and subscription
        try {
          await this.createWallet({ user_id: targetId, name: 'Cash', balance: 150000, color: '#10B981' });
          await this.createWallet({ user_id: targetId, name: 'Bank Card', balance: 850000, color: '#3B82F6' });
          await this.createOrUpdateSubscription(targetId, 'Business');
        } catch (subErr) {
          console.error('Error creating admin wallets/sub:', subErr);
        }
        return newAdmin;
      }
    }

    // 1. Try directly by document ID
    const byId = await getDoc(doc(firestore, 'users', cleanId));
    if (byId.exists()) return byId.data() as DBUser;

    // 1b. Try 'user_tg_' prefixed document ID
    const byIdPrefixed = await getDoc(doc(firestore, 'users', 'user_tg_' + cleanId));
    if (byIdPrefixed.exists()) return byIdPrefixed.data() as DBUser;
    
    // 2. Try by telegram_id
    const byTg = await getDocs(query(collection(firestore, 'users'), where('telegram_id', '==', cleanId), limit(1)));
    if (!byTg.empty) return byTg.docs[0].data() as DBUser;

    const numericId = Number(cleanId);
    if (!isNaN(numericId)) {
      const byTgNum = await getDocs(query(collection(firestore, 'users'), where('telegram_id', '==', numericId), limit(1)));
      if (!byTgNum.empty) return byTgNum.docs[0].data() as DBUser;
    }

    // 3. Try by username
    const byUn = await getDocs(query(collection(firestore, 'users'), where('username', '==', cleanId), limit(1)));
    if (!byUn.empty) return byUn.docs[0].data() as DBUser;

    const byUnLower = await getDocs(query(collection(firestore, 'users'), where('username', '==', cleanId.toLowerCase()), limit(1)));
    if (!byUnLower.empty) return byUnLower.docs[0].data() as DBUser;
    
    return undefined;
  }

  async createUser(user: Omit<DBUser, 'created_at'>): Promise<DBUser> {
    const newUser: DBUser = {
      ...user,
      created_at: new Date().toISOString(),
    };
    await setDoc(doc(firestore, 'users', newUser.id), newUser);
    return newUser;
  }

  async updateUser(id: string, updates: Partial<Omit<DBUser, 'id' | 'created_at'>>): Promise<DBUser | undefined> {
    const user = await this.getUser(id);
    if (!user) return undefined;
    await updateDoc(doc(firestore, 'users', user.id), updates);
    return { ...user, ...updates };
  }

  async deleteUser(id: string): Promise<boolean> {
    const user = await this.getUser(id);
    if (!user) return false;
    
    await deleteDoc(doc(firestore, 'users', user.id));
    
    const collections = ['wallets', 'expenses', 'incomes', 'budgets', 'subscriptions', 'receipts', 'payments'];
    for (const col of collections) {
      const docs = await getDocs(query(collection(firestore, col), where('user_id', '==', user.id)));
      const { writeBatch } = await import('firebase/firestore'); const batch = writeBatch(firestore);
      docs.forEach(d => batch.delete(d.ref));
      await batch.commit();
    }
    return true;
  }

  async getWallets(userId: string): Promise<DBWallet[]> {
    const s = await getDocs(query(collection(firestore, 'wallets'), where('user_id', '==', userId)));
    return s.docs.map(d => d.data() as DBWallet);
  }

  async createWallet(wallet: Omit<DBWallet, 'id' | 'created_at'>): Promise<DBWallet> {
    const id = 'wallet_' + Math.random().toString(36).substring(2, 11);
    const newWallet: DBWallet = {
      ...wallet,
      id,
      created_at: new Date().toISOString(),
    };
    await setDoc(doc(firestore, 'wallets', id), newWallet);
    return newWallet;
  }

  async updateWalletBalance(walletId: string, amountChange: number): Promise<DBWallet | undefined> {
    const snap = await getDoc(doc(firestore, 'wallets', walletId));
    if (!snap.exists()) return undefined;
    const w = snap.data() as DBWallet;
    const newBal = w.balance + amountChange;
    await updateDoc(doc(firestore, 'wallets', walletId), { balance: newBal });
    return { ...w, balance: newBal };
  }

  async deleteWallet(id: string): Promise<boolean> {
    await deleteDoc(doc(firestore, 'wallets', id));
    return true;
  }

  getCategories(): DBCategory[] {
    return DEFAULT_CATEGORIES;
  }

  async getExpenses(userId: string): Promise<DBExpense[]> {
    const s = await getDocs(query(collection(firestore, 'expenses'), where('user_id', '==', userId)));
    return s.docs.map(d => d.data() as DBExpense);
  }

  async createExpense(expense: Omit<DBExpense, 'id' | 'created_at'>): Promise<DBExpense> {
    const id = 'exp_' + Math.random().toString(36).substring(2, 11);
    const e: DBExpense = {
      ...expense,
      id,
      created_at: new Date().toISOString(),
    };
    await setDoc(doc(firestore, 'expenses', id), e);
    return e;
  }

  async getIncomes(userId: string): Promise<DBIncome[]> {
    const s = await getDocs(query(collection(firestore, 'incomes'), where('user_id', '==', userId)));
    return s.docs.map(d => d.data() as DBIncome);
  }

  async createIncome(income: Omit<DBIncome, 'id' | 'created_at'>): Promise<DBIncome> {
    const id = 'inc_' + Math.random().toString(36).substring(2, 11);
    const i: DBIncome = {
      ...income,
      id,
      created_at: new Date().toISOString(),
    };
    await setDoc(doc(firestore, 'incomes', id), i);
    return i;
  }

  async getBudgets(userId: string): Promise<DBBudget[]> {
    const s = await getDocs(query(collection(firestore, 'budgets'), where('user_id', '==', userId)));
    return s.docs.map(d => d.data() as DBBudget);
  }

  async createOrUpdateBudget(userId: string, categoryId: string, limitAmt: number): Promise<DBBudget> {
    const qs = await getDocs(query(collection(firestore, 'budgets'), where('user_id', '==', userId), where('category_id', '==', categoryId), limit(1)));
    if (!qs.empty) {
      const docSnap = qs.docs[0];
      await updateDoc(doc(firestore, 'budgets', docSnap.id), { monthly_limit: limitAmt });
      return { ...docSnap.data() as DBBudget, monthly_limit: limitAmt };
    } else {
      const id = 'bug_' + Math.random().toString(36).substring(2, 11);
      const b: DBBudget = {
        id,
        user_id: userId,
        category_id: categoryId,
        monthly_limit: limitAmt,
        
        created_at: new Date().toISOString()
      };
      await setDoc(doc(firestore, 'budgets', id), b);
      return b;
    }
  }

  async getSubscription(userId: string): Promise<DBSubscription | undefined> {
    const s = await getDoc(doc(firestore, 'subscriptions', userId));
    if (s.exists()) return s.data() as DBSubscription;
    return undefined;
  }

  async createOrUpdateSubscription(userId: string, plan: 'Free' | 'Business' | 'Premium'): Promise<DBSubscription> {
    const sub: DBSubscription = {
      id: 'sub_' + Math.random().toString(36).substring(2, 11),
      user_id: userId,
      status: 'active',
      plan,
      start_date: new Date().toISOString(),
      end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    };
    await setDoc(doc(firestore, 'subscriptions', userId), sub);
    return sub;
  }

  async getReceipts(userId: string): Promise<DBOCRReceipt[]> {
    const s = await getDocs(query(collection(firestore, 'receipts'), where('user_id', '==', userId)));
    return s.docs.map(d => d.data() as DBOCRReceipt);
  }

  async createReceipt(receipt: Omit<DBOCRReceipt, 'id' | 'created_at'>): Promise<DBOCRReceipt> {
    const id = 'rcpt_' + Math.random().toString(36).substring(2, 11);
    const r: DBOCRReceipt = {
      ...receipt,
      id,
      created_at: new Date().toISOString()
    };
    await setDoc(doc(firestore, 'receipts', id), r);
    return r;
  }

  async updateReceiptStatus(id: string, status: 'pending' | 'saved'): Promise<boolean> {
    await updateDoc(doc(firestore, 'receipts', id), { status });
    return true;
  }

  async getReferralsCount(userId: string): Promise<number> {
    const countQuery = await getDocs(query(collection(firestore, 'referrals'), where('referrer_id', '==', userId)));
    return countQuery.size;
  }

  async createReferral(referrerId: string, refereeId: string): Promise<boolean> {
    const id = 'ref_' + Math.random().toString(36).substring(2, 11);
    await setDoc(doc(firestore, 'referrals', id), {
      id,
      referrer_id: referrerId,
      referee_id: refereeId,
      created_at: new Date().toISOString()
    });
    return true;
  }

  async createPayment(payment: Omit<DBPayment, 'id' | 'created_at'>): Promise<DBPayment> {
    const id = 'pay_' + Math.random().toString(36).substring(2, 11);
    const p: DBPayment = {
      ...payment,
      id,
      created_at: new Date().toISOString()
    };
    await setDoc(doc(firestore, 'payments', id), p);
    return p;
  }

  async seedSimulatorData() {
    const testUser = await this.getUser('simulator_user');
    if (!testUser) {
      await this.createUser({
        id: 'user_tg_simulator_user',
        telegram_id: 'simulator_user',
        username: 'default_admin',
        first_name: 'Alex Sterling',
        plan: 'Business',
        currency: 'USD',
        timezone: 'America/New_York',
      });
      await this.createWallet({ user_id: 'user_tg_simulator_user', name: 'Cash', balance: 50, color: '#10B981' });
      await this.createOrUpdateSubscription('user_tg_simulator_user', 'Business');
    }
    
    // Seed default admin specifically!
    const adminUser = await this.getUser('admin');
    if (!adminUser) {
      await this.createUser({
        id: 'user_tg_admin',
        telegram_id: 'admin',
        username: 'superadmin',
        first_name: 'System Admin',
        plan: 'Premium',
        currency: 'USD',
        timezone: 'UTC',
      });
      await this.createWallet({ user_id: 'user_tg_admin', name: 'Cash', balance: 5000, color: '#10B981' });
      await this.createOrUpdateSubscription('user_tg_admin', 'Premium');
    }
    
    const husmanAdmin = await this.getUser('husman@admin');
    if (!husmanAdmin) {
      await this.createUser({
        id: 'user_tg_husman_admin',
        telegram_id: 'husman@admin',
        username: 'husman_admin',
        first_name: 'Husman',
        plan: 'Premium',
        currency: 'USD',
        timezone: 'UTC',
      });
      await this.createWallet({ user_id: 'user_tg_husman_admin', name: 'Cash', balance: 5000, color: '#10B981' });
      await this.createOrUpdateSubscription('user_tg_husman_admin', 'Premium');
    }
  }
}

export const db = new Database();

// Seed initial
// db.seedSimulatorData().catch(e => console.error("Simulator Seed failed:", e));
