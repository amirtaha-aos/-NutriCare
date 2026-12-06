import {referenceFoods,foodMatches} from './catalogSearch';
import AsyncStorage from '@react-native-async-storage/async-storage';
import EncryptedStorage from 'react-native-encrypted-storage';
import {savedCareAccount} from './care.service';
import { aiRequest } from './aiGateway.service';
import { makeMealPlan, workoutTemplate, exerciseGuidance, labTrends } from './realLogic';
import { format, startOfWeek, subDays } from 'date-fns';
import type { InternalAxiosRequestConfig } from 'axios';

type JsonRecord = Record<string, any>;

const STORAGE_KEY = 'nutricare.personal.v2';
const localDay = (value: any = new Date()) => format(new Date(value), 'yyyy-MM-dd');
const inRange = (value: any, start?: string, end?: string) => (!start || localDay(value) >= start.slice(0,10)) && (!end || localDay(value) <= end.slice(0,10));

const nowIso = () => new Date().toISOString();
const makeId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;

const foodCatalog = [
  {
    id: 'food_apple',
    name: 'Apple',
    description: 'Fresh medium apple',
    servingSize: '1',
    servingUnit: 'medium',
    nutrition: { calories: 95, protein: 0.5, carbs: 25, fats: 0.3, fiber: 4.4, sugar: 19, sodium: 2 },
    createdAt: nowIso(),
  },
  {
    id: 'food_banana',
    name: 'Banana',
    description: 'Fresh medium banana',
    servingSize: '1',
    servingUnit: 'medium',
    nutrition: { calories: 105, protein: 1.3, carbs: 27, fats: 0.4, fiber: 3.1, sugar: 14, sodium: 1 },
    createdAt: nowIso(),
  },
  {
    id: 'food_chicken_breast',
    name: 'Chicken breast',
    description: 'Cooked skinless chicken breast',
    servingSize: '100',
    servingUnit: 'g',
    nutrition: { calories: 165, protein: 31, carbs: 0, fats: 3.6, fiber: 0, sugar: 0, sodium: 74 },
    createdAt: nowIso(),
  },
  {
    id: 'food_brown_rice',
    name: 'Brown rice',
    description: 'Cooked brown rice',
    servingSize: '1',
    servingUnit: 'cup',
    nutrition: { calories: 216, protein: 5, carbs: 45, fats: 1.8, fiber: 3.5, sugar: 0.7, sodium: 10 },
    createdAt: nowIso(),
  },
  {
    id: 'food_egg',
    name: 'Egg',
    description: 'Large boiled egg',
    servingSize: '1',
    servingUnit: 'large',
    nutrition: { calories: 78, protein: 6.3, carbs: 0.6, fats: 5.3, fiber: 0, sugar: 0.6, sodium: 62 },
    createdAt: nowIso(),
  },
  {
    id: 'food_oatmeal',
    name: 'Oatmeal',
    description: 'Cooked oats',
    servingSize: '1',
    servingUnit: 'cup',
    nutrition: { calories: 154, protein: 6, carbs: 27, fats: 3, fiber: 4, sugar: 1, sodium: 2 },
    createdAt: nowIso(),
  },
  {
    id: 'food_greek_yogurt',
    name: 'Greek yogurt',
    description: 'Plain low-fat Greek yogurt',
    servingSize: '170',
    servingUnit: 'g',
    nutrition: { calories: 100, protein: 17, carbs: 6, fats: 0.7, fiber: 0, sugar: 6, sodium: 61 },
    createdAt: nowIso(),
  },
  {
    id: 'food_salmon',
    name: 'Salmon',
    description: 'Cooked salmon fillet',
    servingSize: '100',
    servingUnit: 'g',
    nutrition: { calories: 208, protein: 20, carbs: 0, fats: 13, fiber: 0, sugar: 0, sodium: 59 },
    createdAt: nowIso(),
  },
  {
    id: 'food_avocado',
    name: 'Avocado',
    description: 'Fresh avocado',
    servingSize: '100',
    servingUnit: 'g',
    nutrition: { calories: 160, protein: 2, carbs: 9, fats: 15, fiber: 7, sugar: 0.7, sodium: 7 },
    createdAt: nowIso(),
  },
  {
    id: 'food_milk',
    name: 'Milk',
    description: 'Low-fat milk',
    servingSize: '1',
    servingUnit: 'cup',
    nutrition: { calories: 102, protein: 8.2, carbs: 12, fats: 2.4, fiber: 0, sugar: 12, sodium: 107 },
    createdAt: nowIso(),
  },
];

const defaultState = () => ({
  users: [
    {
      id: 'user_default',
      email: '',
      name: 'User',
      age: undefined,
      gender: 'other',
      weight: undefined,
      height: undefined,
      activityLevel: 'moderate',
      goals: {
        dailyCalories: 2000,
        dailyProtein: 125,
        dailyCarbs: 225,
        dailyFats: 67,
        goalType: 'maintain',
      },
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
  ],
  currentUserId: 'user_default',
  meals: [],
  exercises: [],
  moods: [],
  medications: [],
  labTests: [],
  mealPlans: [],
  chatSessions: [],
  breathingLogs: [],
  customFoods: [],
  workoutPlans: [],
});

class LocalApiService {
  private queue: Promise<any> = Promise.resolve();
  private storageKey=STORAGE_KEY;
  private account: JsonRecord|null=null;
  private async load(): Promise<JsonRecord> {
    const raw = await EncryptedStorage.getItem(this.storageKey);
    if (raw) return JSON.parse(raw);
    if(this.account){const state=defaultState();state.users[0]={...state.users[0],id:this.account.id,name:this.account.name,email:this.account.email||''};state.currentUserId=this.account.id;await this.save(state);return state;}
    const legacy = await AsyncStorage.getItem('nutricare2.localApi.v1');
    const state = legacy ? JSON.parse(legacy) : defaultState();
    const owner = state.currentUserId || state.users[0].id;
    state.currentUserId = owner;
    for (const user of state.users) delete user.password;
    for (const key of ['medications','labTests']) {
      state[key] = (state[key] || []).map((item: JsonRecord) => ({...item, userId: item.userId || owner}));
    }
    // Old AI results had no provenance: retain records, never present them as verified analysis.
    state.labTests = state.labTests.map((item: JsonRecord) => item.results?.provenance ? item : {...item, status:'unverified', results:{}, findings:[]});
    state.customFoods ||= []; state.workoutPlans ||= [];
    await this.save(state);
    if (legacy) await AsyncStorage.removeItem('nutricare2.localApi.v1');
    return state;
  }

  private async save(state: JsonRecord) {
    await EncryptedStorage.setItem(this.storageKey, JSON.stringify(state));
  }

  async handle(config: InternalAxiosRequestConfig) {
    const account=await savedCareAccount();
    if(!account)return this.fail('Please sign in before opening personal records.',401);
    const next = this.queue.then(() => {this.account=account;this.storageKey=STORAGE_KEY+'.'+account.id;return this.execute(config);});
    this.queue = next.catch(() => undefined);
    return next;
  }

  private success<T>(data: T, status = 200) {
    return { status, data: { success: true, data } };
  }

  private message(message: string, status = 200) {
    return { status, data: { success: true, message } };
  }

  private fail(message: string, status = 400) {
    return { status, data: { success: false, message } };
  }

  private parseBody(data: any) {
    if (!data) return {};
    if (typeof data === 'string') {
      try {
        return JSON.parse(data);
      } catch {
        return {};
      }
    }
    return data;
  }

  private normalizePath(config: InternalAxiosRequestConfig) {
    const raw = config.url || '/';
    const base = config.baseURL || '';
    const withoutBase = raw.startsWith(base) ? raw.slice(base.length) : raw;
    return withoutBase.startsWith('/') ? withoutBase : `/${withoutBase}`;
  }

  private async execute(config: InternalAxiosRequestConfig) {
    const method = (config.method || 'get').toLowerCase();
    const pathWithQuery = this.normalizePath(config);
    const [path, queryString = ''] = pathWithQuery.split('?');
    const query = new URLSearchParams(queryString);
    const body = this.parseBody(config.data);
    const state = await this.load();
    const currentUser = state.users.find((user: JsonRecord) => user.id === state.currentUserId) || state.users[0];

    const catalog = [...foodCatalog, ...referenceFoods, ...(state.customFoods || []).filter((f: JsonRecord) => f.userId === currentUser.id)];
    if (path === '/auth/register' || path === '/auth/login') return this.fail('This edition uses a private on-device profile, not an online account.', 409);
    if (path === '/auth/me' && method === 'get') {
      return this.success(this.publicUser(currentUser));
    }

    if (path === '/auth/refresh') return this.fail('Online account sessions are not used in this personal edition.',409);

    if (path === '/auth/logout' && method === 'post') {
      return this.message('Logged out');
    }

    if (path === '/users/profile' && method === 'get') {
      return this.success(this.publicUser(currentUser));
    }

    if (path === '/users/profile' && method === 'put') {
      const allowed = ['name','age','gender','weight','height','activityLevel','goals'];
      for (const key of allowed) if (key !== 'goals' && body[key] !== undefined) currentUser[key] = body[key];
      if(body.goals?.goalType && ['lose','gain','maintain'].includes(body.goals.goalType))currentUser.goals={...currentUser.goals,goalType:body.goals.goalType};
      for (const key of ['age','weight','height']) if (currentUser[key] != null && (!Number.isFinite(Number(currentUser[key])) || Number(currentUser[key]) <= 0)) return this.fail('Enter valid positive profile measurements.');
      currentUser.updatedAt = nowIso();
      await this.save(state);
      return this.success(this.publicUser(currentUser));
    }

    if (path === '/users/goals' && method === 'put') {
      for(const key of ['dailyCalories','dailyProtein','dailyCarbs','dailyFats']) if(body[key] != null && (!Number.isFinite(Number(body[key])) || Number(body[key]) <= 0)) return this.fail('Goals must be positive numbers.');
      currentUser.goals = { ...(currentUser.goals || {}), ...body };
      currentUser.updatedAt = nowIso();
      await this.save(state);
      return this.success(this.publicUser(currentUser));
    }

    if (path === '/foods/search' && method === 'get') {
      const term = String(config.params?.query || query.get('query') || '').toLowerCase();
      const page = Number(config.params?.page || query.get('page') || 1);
      const limit = Number(config.params?.limit || query.get('limit') || 20);
      const matches = catalog.filter(food => {
        return foodMatches(food,term);
      });
      const start = (page - 1) * limit;
      return {
        status: 200,
        data: {
          success: true,
          data: matches.slice(start, start + limit),
          pagination: { page, limit, total: matches.length, totalPages: Math.ceil(matches.length / limit) },
        },
      };
    }

    if ((path === '/nutrition/foods/search' || path === '/nutrition/foods') && method === 'get') {
      const term = String(config.params?.query || query.get('query') || '').toLowerCase();
      const matches = catalog.filter(food => foodMatches(food,term));
      return this.success(matches);
    }

    if (path === '/foods/custom' && method === 'post') {
      if (!String(body.name || '').trim()) return this.fail('Enter a food name.');
      const nutrition = body.nutrition || {};
      for (const key of ['calories','protein','carbs','fats']) if (typeof nutrition[key] !== 'number' || !Number.isFinite(nutrition[key]) || nutrition[key] < 0) return this.fail('Enter non-negative nutrition values from the label.');
      const food = {id:makeId('food'), userId:currentUser.id, name:String(body.name).trim(), servingSize:String(body.servingSize || '1'), servingUnit:String(body.servingUnit || 'serving'), nutrition, description:'User-entered label values', createdAt:nowIso()};
      state.customFoods.push(food); await this.save(state); return this.success(food,201);
    }
    if (path === '/nutrition/analyze-food' || path === '/nutrition/analyze-partial') {
      const result=await aiRequest('food',{imageBase64:body.imageBase64,description:body.description});
      const scan={...result,id:makeId('scan'),analyzedAt:nowIso()};
      state.foodScans=[scan,...(state.foodScans||[])];await this.save(state);
      return this.success(scan);
    }
    if (path === '/nutrition/scan-barcode' && method === 'post') {
      const food = catalog.find(item => item.barcode && item.barcode === body.barcode);
      return food ? this.success(food) : this.fail('Barcode not found. Enter the nutrition label manually.',404);
    }
    if(path==='/nutrition/food-scans' && method==='get')return this.success(state.foodScans||[]);
    if (path === '/nutrition/stats' && method === 'get') {
      const today = localDay();
      const meals = state.meals.filter((meal: JsonRecord) => meal.userId === currentUser.id && localDay(meal.consumedAt) === today);
      return this.success(this.dailySummary(today, meals, currentUser.goals));
    }

    if (path.startsWith('/foods/barcode/') && method === 'get') {
      const barcode = decodeURIComponent(path.split('/').pop() || '');
      const food = catalog.find(item => item.barcode === barcode);
      return food ? this.success(food) : this.fail('Food not found for this barcode', 404);
    }

    if (path.startsWith('/foods/') && method === 'get') {
      const foodId = decodeURIComponent(path.split('/').pop() || '');
      const food = catalog.find(item => item.id === foodId);
      return food ? this.success(food) : this.fail('Food not found', 404);
    }

    if (path === '/meals' && method === 'post') {
      const food = catalog.find(item => item.id === body.foodId);
      if (!food) return this.fail('Food not found', 404);
      const servings = Number(body.servings);
      if (!Number.isFinite(servings) || servings <= 0 || servings > 100) return this.fail('Servings must be between 0 and 100.');
      if (body.consumedAt && !Number.isFinite(Date.parse(body.consumedAt))) return this.fail('Invalid date.');
      const meal = {
        id: makeId('meal'),
        userId: currentUser.id,
        foodId: food.id,
        food,
        servings,
        mealType: body.mealType || 'snack',
        consumedAt: body.consumedAt || nowIso(),
        createdAt: nowIso(),
        nutrition: this.scaleNutrition(food.nutrition, servings),
      };
      state.meals.push(meal);
      await this.save(state);
      return this.success(meal, 201);
    }

    if (path === '/meals/daily' && method === 'get') {
      const date = String(config.params?.date || query.get('date') || localDay());
      const meals = state.meals.filter((meal: JsonRecord) => meal.userId === currentUser.id && localDay(meal.consumedAt) === date);
      return this.success(this.dailySummary(date, meals, currentUser.goals));
    }

    if (path === '/meals/history' && method === 'get') {
      const meals = state.meals.filter((meal: JsonRecord) => meal.userId === currentUser.id && inRange(meal.consumedAt,config.params?.startDate,config.params?.endDate));
      return this.success(meals.sort((a: JsonRecord, b: JsonRecord) => String(b.consumedAt).localeCompare(String(a.consumedAt))));
    }

    if (path.startsWith('/meals/') && method === 'delete') {
      const mealId = path.split('/').pop();
      state.meals = state.meals.filter((meal: JsonRecord) => meal.id !== mealId || meal.userId !== currentUser.id);
      await this.save(state);
      return this.message('Meal deleted');
    }

    if (path.startsWith('/meals/') && method === 'put') {
      const mealId = path.split('/').pop();
      const meal = state.meals.find((item: JsonRecord) => item.id === mealId && item.userId === currentUser.id);
      if (!meal) return this.fail('Meal not found', 404);
      if (body.servings !== undefined) {
        if (!Number.isFinite(Number(body.servings)) || Number(body.servings) <= 0 || Number(body.servings) > 100) return this.fail('Invalid serving count.');
        meal.servings = Number(body.servings);
        meal.nutrition = this.scaleNutrition(meal.food.nutrition, meal.servings);
      }
      if (body.mealType) meal.mealType = body.mealType;
      await this.save(state);
      return this.success(meal);
    }

    if (path === '/exercise/log' && method === 'post') {
      if (!String(body.name || '').trim() || !Number.isFinite(Number(body.duration)) || Number(body.duration) <= 0 || Number(body.duration)>1440) return this.fail('Enter a name and valid duration.');
      if (body.distance != null && (!Number.isFinite(Number(body.distance)) || Number(body.distance)<0)) return this.fail('Invalid distance.');
      if(body.source==='camera-pose'){const p=body.poseStats;if(!p||!['correctReps','incorrectReps','totalReps','trackedFrames'].every(k=>Number.isInteger(p[k])&&p[k]>=0)||p.totalReps!==p.correctReps+p.incorrectReps||p.totalReps<1)return this.fail('Invalid camera repetition summary.');}
      const caloriesBurned = this.exerciseCalories(body.type, Number(body.duration || 0), body.intensity || 'moderate', Number(currentUser.weight || 70));
      const exercise = {
        _id: makeId('exercise'),
        userId: currentUser.id,
        type: body.type,
        name: body.name,
        duration: Number(body.duration || 0),
        intensity: body.intensity || 'moderate',
        distance: body.distance ? Number(body.distance) : undefined,
        caloriesBurned,
        date: body.date || nowIso(),
        notes: body.notes,
        source: body.source==='camera-pose'?'camera-pose':'manual',
        ...(body.source==='camera-pose'?{poseStats:body.poseStats}:{}),
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      state.exercises.push(exercise);
      await this.save(state);
      return this.success(exercise, 201);
    }

    if (path === '/exercise/history' && method === 'get') {
      const exercises = state.exercises.filter((item: JsonRecord) => item.userId === currentUser.id && inRange(item.date,config.params?.startDate,config.params?.endDate));
      return this.success(exercises.sort((a: JsonRecord, b: JsonRecord) => String(b.date).localeCompare(String(a.date))));
    }

    if ((path === '/exercise/daily-stats' || path === '/exercise/stats') && method === 'get') {
      const date = String(config.params?.date || query.get('date') || localDay());
      const exercises = state.exercises.filter((item: JsonRecord) => item.userId === currentUser.id && localDay(item.date) === date);
      return this.success(this.exerciseStats(exercises));
    }

    if (path === '/exercise/weekly-stats' && method === 'get') {
      const end=String(config.params?.endDate || localDay());
      const start=String(config.params?.startDate || localDay(subDays(new Date(end+'T12:00:00'),6)));
      const exercises = state.exercises.filter((item: JsonRecord) => item.userId === currentUser.id && inRange(item.date,start,end));
      const dates=[...new Set<string>(exercises.map((x:JsonRecord)=>localDay(x.date)))].sort();
      return this.success({ ...this.exerciseStats(exercises), days: dates.map(date=>({date,...this.exerciseStats(exercises.filter((x:JsonRecord)=>localDay(x.date)===date))})) });
    }

    if (path.startsWith('/exercise/') && method === 'delete') {
      const exerciseId = path.split('/').pop();
      state.exercises = state.exercises.filter((item: JsonRecord) => item._id !== exerciseId || item.userId !== currentUser.id);
      await this.save(state);
      return this.message('Exercise deleted');
    }

    if (path === '/mood/log' && method === 'post') {
      if (!['great','good','okay','bad','terrible'].includes(body.mood)) return this.fail('Choose your mood.');
      if (body.sleep != null && (!Number.isFinite(Number(body.sleep)) || Number(body.sleep)<0 || Number(body.sleep)>24)) return this.fail('Sleep must be between 0 and 24 hours.');
      const mood = {
        _id: makeId('mood'),
        userId: currentUser.id,
        mood: body.mood,
        moodScore: this.moodScore(body.mood),
        energy: body.energy,
        stress: body.stress,
        activities: body.activities || [],
        factors: body.factors || [],
        sleep: body.sleep,
        notes: body.notes,
        date: nowIso(),
      };
      state.moods.push(mood);
      await this.save(state);
      return this.success(mood, 201);
    }

    if (path === '/mood/history' && method === 'get') {
      const start=config.params?.startDate || localDay(subDays(new Date(),Math.max(1,Math.min(365,Number(query.get('days') || 30)))-1));
      const moods = state.moods.filter((item: JsonRecord) => item.userId === currentUser.id && inRange(item.date,start,config.params?.endDate || localDay()));
      return this.success(moods.sort((a: JsonRecord, b: JsonRecord) => String(b.date).localeCompare(String(a.date))));
    }

    if (path === '/mood/analytics' && method === 'get') {
      const start=config.params?.startDate || localDay(subDays(new Date(),Math.max(1,Math.min(365,Number(query.get('days') || 30)))-1));
      const moods = state.moods.filter((item: JsonRecord) => item.userId === currentUser.id && inRange(item.date,start,config.params?.endDate || localDay()));
      return this.success(this.moodAnalytics(moods));
    }

    if (path === '/mood/breathing/log' && method === 'post') {
      state.breathingLogs.push({ _id: makeId('breathing'), userId: currentUser.id, ...body, date: nowIso() });
      await this.save(state);
      return this.message('Breathing session saved');
    }

    if (path === '/gamification/profile' && method === 'get') {
      return this.success(this.gamificationProfile(state, currentUser.id));
    }

    if (path === '/gamification/leaderboard' && method === 'get') {
      return this.success([{userId:currentUser.id,username:currentUser.name || 'You',weeklyXp:this.weeklyXp(state,currentUser.id),weekNumber:this.weekNumber(new Date()),year:new Date().getFullYear()}]);
    }
    if (path === '/gamification/rank' && method === 'get') {
      return this.success({ rank: 1, weeklyXp: this.weeklyXp(state, currentUser.id) });
    }

    if (path === '/gamification/challenges' && method === 'get') {
      return this.success(this.challenges(state, currentUser.id));
    }

    if (path.includes('/gamification/challenges/') && method === 'post') {
      return this.message('Challenge joined');
    }

    if (path === '/health/profile' && method === 'get') {
      return this.success({ medications: state.medications.filter((x:JsonRecord)=>x.userId===currentUser.id), labTests: state.labTests.filter((x:JsonRecord)=>x.userId===currentUser.id) });
    }

    if (path === '/health/medication' && method === 'post') {
      if (!String(body.name || '').trim() || !String(body.dosage || '').trim()) return this.fail('Enter medication name and dose.');
      const medication = {name:body.name,dosage:body.dosage,frequency:body.frequency,startDate:body.startDate || nowIso(),endDate:body.endDate,notes:body.notes,_id:makeId('med'),userId:currentUser.id,createdAt:nowIso()};
      state.medications.push(medication);
      await this.save(state);
      return this.success(medication, 201);
    }

    if (path.startsWith('/health/medication/') && method === 'delete') {
      const id = path.split('/').pop();
      state.medications = state.medications.filter((item: JsonRecord) => item._id !== id || item.userId !== currentUser.id);
      await this.save(state);
      return this.message('Medication deleted');
    }

    if (path === '/health/drug-interactions' && method === 'get') {
      const medications = state.medications.filter((x:JsonRecord)=>x.userId===currentUser.id).map(({name,dosage,frequency,notes}:JsonRecord)=>({name,dosage,frequency,notes}));
      return this.success(await aiRequest('drugs',{medications,profile:{age:currentUser.age,gender:currentUser.gender}}));
    }
    if (path === '/health/lab-test' && method === 'post') {
      const results = await aiRequest('lab',{imageBase64:body.imageBase64,testType:body.testType,notes:body.notes,profile:{age:currentUser.age,gender:currentUser.gender}});
      const labTest = {_id:makeId('lab'),userId:currentUser.id,testType:body.testType || 'Lab report',testDate:body.testDate || nowIso(),notes:body.notes,status:'review_required',createdAt:nowIso(),results};
      state.labTests.push(labTest); await this.save(state); return this.success({labTest},201);
    }
    if (path.startsWith('/health/lab-test/') && method === 'delete') {
      const id = path.split('/').pop();
      state.labTests = state.labTests.filter((item: JsonRecord) => item._id !== id || item.userId !== currentUser.id);
      await this.save(state);
      return this.message('Lab test deleted');
    }

    if (path === '/health/lab-trends' && method === 'get') {
      return this.success(labTrends(state.labTests.filter((x:JsonRecord)=>x.userId===currentUser.id && x.results?.provenance)));
    }

    if (path === '/health/health-insights' && method === 'get') {
      return this.success({ insights: this.healthInsights(state, currentUser.id) });
    }

    if (path === '/chat/session' && method === 'post') {
      const session = { _id: makeId('chat'), userId: currentUser.id, title: body.title || 'Nutrition Chat', messages: [], createdAt: nowIso(), updatedAt: nowIso() };
      state.chatSessions.push(session);
      await this.save(state);
      return this.success(session, 201);
    }

    if (path === '/chat/message' && method === 'post') {
      const response = await aiRequest('chat',{message:body.message,history:state.chatSessions.find((x:JsonRecord)=>x._id===body.sessionId && x.userId===currentUser.id)?.messages?.slice(-12).map((m:JsonRecord)=>({role:m.role,content:m.content}))});
      const reply = response.reply;
      let session = state.chatSessions.find((item: JsonRecord) => item._id === body.sessionId && item.userId === currentUser.id);
      if (!session) {
        session = { _id: makeId('chat'), userId: currentUser.id, title: 'Nutrition Chat', messages: [], createdAt: nowIso(), updatedAt: nowIso() };
        state.chatSessions.push(session);
      }
      session.messages.push({ _id: makeId('msg'), role: 'user', content: body.message, timestamp: nowIso() });
      session.messages.push({ _id: makeId('msg'), role: 'assistant', content: reply, timestamp: nowIso() });
      session.updatedAt = nowIso();
      await this.save(state);
      return this.success({ session, reply });
    }

    if (path === '/chat/voice' && method === 'post') {
      const result = await aiRequest('chat',{message:body.transcribedText || body.message});
      return this.success({...result,transcript:body.transcribedText || body.message});
    }

    if (path === '/chat/sessions' && method === 'get') {
      return this.success(state.chatSessions.filter((item: JsonRecord) => item.userId === currentUser.id));
    }

    if (path.startsWith('/chat/session/') && (method === 'get' || method === 'put')) {
      const session=state.chatSessions.find((x:JsonRecord)=>x._id===path.split('/').pop() && x.userId===currentUser.id);
      if(!session)return this.fail('Session not found.',404);
      if(method==='put'){session.title=String(body.title || session.title).slice(0,100);await this.save(state);}
      return this.success(session);
    }
    if (path.startsWith('/chat/session/') && method === 'delete') {
      const id = path.split('/').pop();
      state.chatSessions = state.chatSessions.filter((item: JsonRecord) => item._id !== id || item.userId !== currentUser.id);
      await this.save(state);
      return this.message('Chat deleted');
    }

    if (path === '/meal-plan' && method === 'get') {
      return this.success(state.mealPlans.filter((plan: JsonRecord) => plan.userId === currentUser.id));
    }

    if (path === '/meal-plan/generate' && method === 'post') {
      const plan = makeMealPlan(currentUser, body);
      state.mealPlans.unshift(plan);
      await this.save(state);
      return this.success(plan, 201);
    }

    if (path.startsWith('/meal-plan/') && method === 'get') {
      const id = path.split('/')[2];
      const plan = state.mealPlans.find((item: JsonRecord) => (item.id === id || item._id === id) && item.userId === currentUser.id);
      if (!plan) return this.fail('Meal plan not found', 404);
      if (path.endsWith('/shopping-list')) return this.success({ shoppingList: plan.shoppingList || [], totalEstimatedCost: plan.totalEstimatedCost ?? null });
      return this.success(plan);
    }

    if (path.startsWith('/meal-plan/') && method === 'post') {
      const id = path.split('/')[2];
      state.mealPlans = state.mealPlans.map((item: JsonRecord) => item.userId === currentUser.id ? ({ ...item, isActive: item.id === id || item._id === id }) : item);
      await this.save(state);
      return this.success(state.mealPlans.find((item: JsonRecord) => (item.id === id || item._id === id) && item.userId === currentUser.id));
    }

    if (path.startsWith('/meal-plan/') && method === 'delete') {
      const id = path.split('/')[2];
      state.mealPlans = state.mealPlans.filter((item: JsonRecord) => (item.id !== id && item._id !== id) || item.userId !== currentUser.id);
      await this.save(state);
      return this.message('Meal plan deleted');
    }

    if (path === '/workout-plan' && method === 'get') return this.success(state.workoutPlans.filter((p:JsonRecord)=>p.userId===currentUser.id));
    if (path === '/workout-plan/generate' && method === 'post') {
      const plan = workoutTemplate(currentUser.id); state.workoutPlans.push(plan); await this.save(state); return this.success(plan,201);
    }
    if (path.startsWith('/workout-plan/') && method === 'post') {
      const id = path.split('/')[2];
      const plan = state.workoutPlans.find((p:JsonRecord)=>p._id===id && p.userId===currentUser.id);
      if(!plan)return this.fail('Plan not found.',404);
      for(const p of state.workoutPlans)if(p.userId===currentUser.id)p.isActive=p._id===id;
      await this.save(state);return this.success(plan);
    }
    if (path === '/exercise-analysis/exercises' && method === 'get') {
      return this.success([
        { id: 'squat', name: 'Squat', muscleGroups: ['legs', 'glutes'], difficulty: 'beginner' },
        { id: 'pushup', name: 'Push-up', muscleGroups: ['chest', 'arms'], difficulty: 'beginner' },
        { id: 'plank', name: 'Plank', muscleGroups: ['core'], difficulty: 'beginner' },
      ]);
    }

    if (path.startsWith('/exercise-analysis/guidance/') && method === 'get') return this.success(exerciseGuidance(path.split('/').pop() || 'squat'));
    if (path.startsWith('/exercise-analysis/')) return this.fail('Automatic movement analysis is not connected. Use the manual workout timer.',503);
    if (path.startsWith('/gesture-music')) return this.fail('Camera gesture recognition is not available in this edition.',503);
    if (path.startsWith('/samsung-health')) return this.fail('Samsung Health is not connected on this device.',503);
    return this.fail(`Local endpoint not implemented: ${method.toUpperCase()} ${path}`, 404);
  }

  private publicUser(user: JsonRecord) {
    const { password, ...safeUser } = user;
    return safeUser;
  }

  private scaleNutrition(nutrition: JsonRecord, servings: number) {
    return Object.fromEntries(
      Object.entries(nutrition).map(([key, value]) => [key, Math.round(Number(value || 0) * servings * 10) / 10])
    );
  }

  private dailySummary(date: string, meals: JsonRecord[], goals: JsonRecord = {}) {
    const totals = meals.reduce(
      (sum, meal) => ({
        totalCalories: sum.totalCalories + Number(meal.nutrition?.calories || 0),
        totalProtein: sum.totalProtein + Number(meal.nutrition?.protein || 0),
        totalCarbs: sum.totalCarbs + Number(meal.nutrition?.carbs || 0),
        totalFats: sum.totalFats + Number(meal.nutrition?.fats || 0),
      }),
      { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFats: 0 }
    );
    const target = {
      calories: goals.dailyCalories || 2000,
      protein: goals.dailyProtein || 125,
      carbs: goals.dailyCarbs || 225,
      fats: goals.dailyFats || 67,
    };
    return {
      date,
      ...totals,
      meals,
      goalProgress: {
        calories: Math.round((totals.totalCalories / target.calories) * 100),
        protein: Math.round((totals.totalProtein / target.protein) * 100),
        carbs: Math.round((totals.totalCarbs / target.carbs) * 100),
        fats: Math.round((totals.totalFats / target.fats) * 100),
      },
    };
  }

  private exerciseCalories(type: string, duration: number, intensity: string, weight = 70) {
    const baseMet: Record<string, number> = { running: 9.8, cycling: 7.5, swimming: 8, walking: 3.5, strength: 6, yoga: 3, cardio: 7 };
    const factor: Record<string, number> = { low: 0.75, moderate: 1, high: 1.25 };
    const met = (baseMet[type] || 5) * (factor[intensity] || 1);
    return Math.round((met * 3.5 * weight / 200) * duration);
  }

  private exerciseStats(exercises: JsonRecord[]) {
    return exercises.reduce(
      (sum, item) => ({
        totalDuration: sum.totalDuration + Number(item.duration || 0),
        totalCalories: sum.totalCalories + Number(item.caloriesBurned || 0),
        totalDistance: sum.totalDistance + Number(item.distance || 0),
        count: sum.count + 1,
      }),
      { totalDuration: 0, totalCalories: 0, totalDistance: 0, count: 0 }
    );
  }

  private moodScore(mood: string) {
    return { terrible: 1, bad: 2, okay: 3, good: 4, great: 5 }[mood] || 3;
  }

  private moodAnalytics(moods: JsonRecord[]) {
    const total = moods.length || 1;
    const averageMood = moods.reduce((sum, item) => sum + Number(item.moodScore || 3), 0) / total;
    const stressMap: Record<string, number> = { none: 0, low: 1, moderate: 2, high: 3, extreme: 4 };
    const averageStress = moods.reduce((sum, item) => sum + (stressMap[item.stress] || 0), 0) / total;
    return {
      averageMood,
      averageStress,
      totalEntries: moods.length,
      moodTrend: moods.length < 2 ? 'stable' : moods[moods.length - 1].moodScore >= moods[0].moodScore ? 'improving' : 'declining',
      insights: moods.length
        ? [{ type: 'positive', message: 'Your check-ins are saved locally and used for trend tracking.' }]
        : [{ type: 'tip', message: 'Log your first mood check-in to unlock personalized insights.' }],
    };
  }

  private totalXp(state: JsonRecord, userId: string) {
    const meals = state.meals.filter((item: JsonRecord) => item.userId === userId).length;
    const exercises = state.exercises.filter((item: JsonRecord) => item.userId === userId).length;
    const moods = state.moods.filter((item: JsonRecord) => item.userId === userId).length;
    return meals * 10 + exercises * 20 + moods * 5;
  }

  private gamificationProfile(state: JsonRecord, userId: string) {
    const totalXp = this.totalXp(state, userId);
    const level = Math.max(1, Math.floor(totalXp / 250) + 1);
    const mealsLogged = state.meals.filter((item: JsonRecord) => item.userId === userId).length;
    const exercisesCompleted = state.exercises.filter((item: JsonRecord) => item.userId === userId).length;
    const badges = [
      { id: 'first_meal', name: 'First Bite', description: 'Log your first meal', icon: 'food', category: 'nutrition', rarity: 'common', xpReward: 25, earned: mealsLogged >= 1, requirement: { type: 'meals', value: 1 } },
      { id: 'meals_10', name: 'Food Logger', description: 'Log 10 meals', icon: 'food', category: 'nutrition', rarity: 'common', xpReward: 50, earned: mealsLogged >= 10, requirement: { type: 'meals', value: 10 } },
      { id: 'first_workout', name: 'First Workout', description: 'Complete your first workout', icon: 'dumbbell', category: 'exercise', rarity: 'common', xpReward: 25, earned: exercisesCompleted >= 1, requirement: { type: 'exercises', value: 1 } },
      { id: 'level_5', name: 'Rising Star', description: 'Reach level 5', icon: 'star', category: 'special', rarity: 'rare', xpReward: 100, earned: level >= 5, requirement: { type: 'level', value: 5 } },
    ];
    return {
      stats: {
        level,
        currentXp: totalXp % 250,
        xpToNextLevel: 250,
        totalXp,
        currentStreak: this.currentStreak(state, userId),
        longestStreak: this.longestStreak(state, userId),
        mealsLogged,
        exercisesCompleted,
        weeklyXp: this.weeklyXp(state,userId),
      },
      badges: { earned: badges.filter(item => item.earned), total: badges.length, all: badges },
      rank: { rank: 1, weeklyXp: this.weeklyXp(state,userId) },
    };
  }

  private currentStreak(state: JsonRecord, userId: string) {
    const dates = new Set(
      [...state.meals, ...state.exercises, ...state.moods]
        .filter((item: JsonRecord) => item.userId === userId)
        .map((item: JsonRecord) => localDay(item.consumedAt || item.date || item.createdAt))
    );
    let streak = 0;
    const date = new Date();
    if (!dates.has(localDay(date))) date.setDate(date.getDate()-1);
    while (dates.has(localDay(date))) {
      streak += 1;
      date.setDate(date.getDate() - 1);
    }
    return streak;
  }

  private weeklyXp(state:JsonRecord,userId:string) {
    const start=localDay(startOfWeek(new Date(),{weekStartsOn:1}));
    const end=localDay();
    return this.totalXp({...state,...Object.fromEntries(['meals','exercises','moods'].map(k=>[k,state[k].filter((x:JsonRecord)=>inRange(x.consumedAt || x.date,start,end))]))},userId);
  }
  private longestStreak(state:JsonRecord,userId:string) {
    const days=[...new Set<string>([...state.meals,...state.exercises,...state.moods].filter((x:JsonRecord)=>x.userId===userId).map((x:JsonRecord)=>localDay(x.consumedAt || x.date)))].sort();
    let best=0,run=0,previous='';
    for(const day of days){run=previous===localDay(subDays(new Date(day+'T12:00:00'),1))?run+1:1;best=Math.max(best,run);previous=day;}
    return best;
  }
  private challenges(state: JsonRecord, userId: string) {
    const meals = state.meals.filter((item: JsonRecord) => item.userId === userId && localDay(item.consumedAt)===localDay()).length;
    const exercises = state.exercises.filter((item: JsonRecord) => item.userId === userId && localDay(item.date)===localDay()).length;
    const weekMeals=state.meals.filter((item:JsonRecord)=>item.userId===userId && inRange(item.consumedAt,localDay(startOfWeek(new Date(),{weekStartsOn:1})),localDay())).length;
    return [
      {
        id: 'daily_3meals',
        title: 'Three Square Meals',
        description: 'Log 3 meals today',
        type: 'daily',
        category: 'nutrition',
        requirement: { type: 'meals', value: 3 },
        xpReward: 30,
        progress: Math.min(meals, 3),
        completed: meals >= 3,
        joined: true,
      },
      {
        id: 'daily_exercise',
        title: 'Get Moving',
        description: 'Complete 1 workout',
        type: 'daily',
        category: 'exercise',
        requirement: { type: 'exercise', value: 1 },
        xpReward: 35,
        progress: Math.min(exercises, 1),
        completed: exercises >= 1,
        joined: true,
      },
      {
        id: 'weekly_meals20',
        title: 'Consistent Logger',
        description: 'Log 20 meals this week',
        type: 'weekly',
        category: 'nutrition',
        requirement: { type: 'meals', value: 20 },
        xpReward: 150,
        progress: Math.min(weekMeals, 20),
        completed: weekMeals >= 20,
        joined: true,
      },
    ];
  }

  private healthInsights(state: JsonRecord, userId: string) {
    const meals = state.meals.filter((item: JsonRecord) => item.userId === userId).length;
    const exercises = state.exercises.filter((item: JsonRecord) => item.userId === userId).length;
    return [
      meals ? `You have logged ${meals} meals. Keep tracking for more accurate nutrition trends.` : 'Start logging meals to get nutrition insights.',
      exercises ? `You have completed ${exercises} workouts.` : 'Add exercise logs to balance calorie intake with activity.',
    ];
  }

  private weekNumber(date: Date) {
    const copied = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = copied.getUTCDay() || 7;
    copied.setUTCDate(copied.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(copied.getUTCFullYear(), 0, 1));
    return Math.ceil((((copied.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  }


}

export const localApiService = new LocalApiService();
