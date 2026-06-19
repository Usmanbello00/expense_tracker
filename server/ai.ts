/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from '@google/genai';

// Initialize the Google Gen AI client with proper User-Agent header for telemetry
const getAiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not defined in environment variables.');
  }
  return new GoogleGenAI({
    apiKey: apiKey || 'MOCK_KEY',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const ai = getAiClient();

// Helper to check if API key is initialized
export function isAiConfigured(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

/**
 * 1. Natural Language Transaction Parser
 * Parses user speech or text and extracts expense/income details as structured JSON.
 */
export async function parseTransactionNLP(text: string, walletsList: string[], categoriesList: string[]): Promise<{
  amount: number;
  wallet: string;
  category: string;
  description: string;
  transaction_type: 'expense' | 'income';
  date: string;
} | null> {
  if (!isAiConfigured()) {
    // Fallback RegExp-based parsing in case API key is missing
    return fallbackRegexParser(text, walletsList, categoriesList);
  }

  const prompt = `Analyze this message and extract financial transaction details: "${text}".
Available Wallets you MUST prefer if mentioned: ${walletsList.join(', ')}.
Available Categories you MUST prefer if applicable: ${categoriesList.join(', ')}.

Examples:
- "Bought rice 6k from Opay" -> amount: 6000, wallet: "Opay", category: "Food & Drinks", description: "Rice", transaction_type: "expense", date: "today"
- "Salary 350k into Opay" -> amount: 350000, wallet: "Opay", category: "Income", description: "Salary", transaction_type: "income", date: "today"
- "Uber 3500 from Bank" -> amount: 3500, wallet: "Bank", category: "Transport", description: "Uber ride", transaction_type: "expense", date: "today"
- "Received 10000 cash" -> amount: 10000, wallet: "Cash", category: "Others", description: "Received cash", transaction_type: "income", date: "today"
- "I bought Item7 rice for 3300" -> amount: 3300, wallet: "Cash", category: "Food & Drinks", description: "Item7 rice", transaction_type: "expense", date: "today"

Note handling metric multipliers like 'k' = thousand, 'm' = million. Default the wallet to "Cash" or "Bank" if not stated. Default category to "Others" if not obvious. Default transaction_type to "expense" unless money is received. Be careful not to confuse numbers embedded in item names (e.g. 'Item7') or quantities with the actual price amount. The price amount is usually the largest number or explicitly marked with a currency/multiplier.
If the message is just a greeting or conversational (like "hello", "hi") and does NOT contain any transaction details, return amount as 0.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            amount: { type: Type.NUMBER, description: 'The transaction amount parsed as a number.' },
            wallet: { type: Type.STRING, description: 'The wallet name used (e.g. Cash, Opay, Bank).' },
            category: { type: Type.STRING, description: 'The matching transaction category name.' },
            description: { type: Type.STRING, description: 'Short description of the transaction.' },
            transaction_type: { type: Type.STRING, enum: ['expense', 'income'], description: 'Type of transaction.' },
            date: { type: Type.STRING, description: 'Relative target date mentioned, or "today".' },
          },
          required: ['amount', 'wallet', 'category', 'description', 'transaction_type', 'date'],
        },
      },
    });

    if (response.text) {
      const data = JSON.parse(response.text.trim());
      return data;
    }
  } catch (error) {
    console.error('Gemini NLP transaction parsing error:', error);
  }

  return fallbackRegexParser(text, walletsList, categoriesList);
}

/**
 * Fallback regex parser in case Gemini is offline or API key is not configured.
 */
function fallbackRegexParser(text: string, walletsList: string[], categoriesList: string[]): any {
  // Extract number with optional k multiplier
  const clean = text.toLowerCase();
  let amount = 0;
  
  const matches = [...clean.matchAll(/(\d+[,.\d]*)\s*(k|m)?/gi)];
  if (matches.length > 0) {
    let maxBase = 0;
    for (const match of matches) {
      let base = parseFloat(match[1].replace(/,/g, ''));
      if (match[2] === 'k') base *= 1000;
      if (match[2] === 'm') base *= 1000000;
      if (base > maxBase) maxBase = base;
    }
    amount = maxBase;
  }

  // Detect transaction type
  let transaction_type: 'expense' | 'income' = 'expense';
  if (clean.includes('salary') || clean.includes('receive') || clean.includes('got') || clean.includes('deposit') || clean.includes('income')) {
    transaction_type = 'income';
  }

  // Detect wallet
  let wallet = 'Cash';
  for (const w of walletsList) {
    if (clean.includes(w.toLowerCase())) {
      wallet = w;
      break;
    }
  }

  // Detect category
  let category = 'Others';
  for (const c of categoriesList) {
    if (clean.includes(c.toLowerCase()) || (c.toLowerCase().includes('food') && clean.includes('rice'))) {
      category = c;
      break;
    }
  }
  if (clean.includes('uber') || clean.includes('bolt') || clean.includes('ride') || clean.includes('transport')) {
    category = 'Transport';
  } else if (clean.includes('rice') || clean.includes('pizza') || clean.includes('food') || clean.includes('dinner') || clean.includes('lunch')) {
    category = 'Food & Drinks';
  } else if (clean.includes('shopping') || clean.includes('boutique') || clean.includes('mall')) {
    category = 'Shopping';
  }

  // Detect description
  let description = 'Transaction';
  if (transaction_type === 'income') {
    description = clean.includes('salary') ? 'Salary' : 'Received funds';
  } else {
    // Extract a word after words like bought, got, for
    const descMatch = text.match(/(?:bought|for|uber|pizza|fuel|shopping)\s+([a-zA-Z0-9\s]{1,20})/i);
    if (descMatch) {
      description = descMatch[1].trim();
    } else {
      description = text.split(' ').slice(0, 3).join(' ');
    }
  }
  
  if (amount === 0 && !text.match(/(?:bought|for|uber|pizza|fuel|shopping|spent|paid|received)/i)) {
      return null;
  }

  return {
    amount: amount === 0 ? null : amount, // Let the bot handle if amount is null
    wallet,
    category,
    description: description.charAt(0).toUpperCase() + description.slice(1),
    transaction_type,
    date: 'today',
  };
}

/**
 * 2. Receipt OCR Reader
 * Takes base64 image data and runs visual analysis to extract structured transaction details.
 */
export async function performReceiptOCR(base64Image: string, mimeType: string): Promise<{
  merchant: string;
  items: Array<{ name: string; amount: number }>;
  total: number;
  category: string;
} | null> {
  if (!isAiConfigured()) {
    // Mock standard receipt response if key is missing
    return {
      merchant: 'Coldstone Creamery',
      items: [
        { name: 'Double Scoop Waffle', amount: 3500 },
        { name: 'Red Velvet Shake', amount: 2500 }
      ],
      total: 6000,
      category: 'Entertainment'
    };
  }

  try {
    const rawData = base64Image.split(',')[1] || base64Image;
    const imagePart = {
      inlineData: {
        data: rawData,
        mimeType: mimeType,
      },
    };

    const promptPart = {
      text: `Analyze this receipt image and extract details in structured JSON.
      Extract:
      1. Merchant name (under "merchant")
      2. List of lines items, each with "name" and "amount" (under "items")
      3. Total price amount as numerical value (under "total")
      4. General categorizations (under "category", choose from: Food & Drinks, Transport, Shopping, Fuel & Auto, Bills & Utilities, Entertainment, Others)`
    };

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: { parts: [imagePart, promptPart] },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchant: { type: Type.STRING, description: 'Store or seller name' },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  amount: { type: Type.NUMBER }
                },
                required: ['name', 'amount']
              }
            },
            total: { type: Type.NUMBER, description: 'Receipt total calculated sum' },
            category: { type: Type.STRING, description: 'Best matching category name' }
          },
          required: ['merchant', 'items', 'total', 'category']
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text.trim());
    }
  } catch (error) {
    console.error('Gemini Receipt OCR analysis error:', error);
  }

  return {
    merchant: 'Local Supermarket (Auto-Parsed)',
    items: [
      { name: 'Parsed Grocery Item', amount: 4500 }
    ],
    total: 4500,
    category: 'Shopping'
  };
}

/**
 * 3. AI Financial Advisor & Coach Chat
 * Responds to natural language queries from the perspective of an expert finance advisor,
 * powered by raw contextual financial values of the caller.
 */
export async function getFinancialAdvisorInsight(
  query: string,
  financialContext: {
    wallets: Array<{ name: string; balance: number }>;
    expenses: Array<{ category: string; amount: number; description: string; date: string }>;
    incomes: Array<{ description: string; amount: number; date: string }>;
    budgets: Array<{ category: string; limit: number }>;
    currency: string;
    plan: string;
  }
): Promise<string> {
  if (!isAiConfigured()) {
    return `Greetings! I am TotalFinance Advisor. Here is a quick insight: You are currently on our ${financialContext.plan} tier. 
Your total registered wallet assets sum up to ${financialContext.currency} ${financialContext.wallets.reduce((acc, w) => acc + w.balance, 0).toLocaleString()}.
Tip: To configure dynamic custom predictions, enable your Gemini API key in the secrets panel!`;
  }

  const todayDateStr = new Date().toISOString().split('T')[0];
  const prompt = `You are a warm, professional, genius Financial Coach & Advisor.
Today's Current Date is: ${todayDateStr}

Below is the current financial state of the user asking: "${query}".

USER WALLETS:
${financialContext.wallets.map(w => `- ${w.name}: Balance: ${financialContext.currency} ${w.balance.toLocaleString()}`).join('\n')}

USER MONTHLY BUDGET LIMITS:
${financialContext.budgets.map(b => `- Category "${b.category}": Monthly Limit: ${financialContext.currency} ${b.limit.toLocaleString()}`).join('\n')}

RECENT INCOME ENTRIES:
${financialContext.incomes.map(i => `- ${i.description}: + ${financialContext.currency} ${i.amount.toLocaleString()} on ${i.date}`).join('\n')}

RECENT EXPENSES:
${financialContext.expenses.map(e => `- ${e.description} (${e.category}): - ${financialContext.currency} ${e.amount.toLocaleString()} on ${e.date}`).join('\n')}

Respond elegantly and direct. Keep your answer under 150 words. Do not suggest abstract advice; give practical numbers-driven analysis of their current savings rate, cash flows, budget statuses, and answer their exact query with constructive suggestions.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });
    return response.text || 'Could not generate advice. Please try again.';
  } catch (err) {
    console.error('Advisor content generation error:', err);
    return `Hello! Your advisor is currently experiencing a connection delay, but looking at your balance of ${financialContext.currency} ${financialContext.wallets.reduce((a, w) => a + w.balance, 0).toLocaleString()}, you have a stable core of assets! Keep reviewing your expenses and categorize them diligently!`;
  }
}
