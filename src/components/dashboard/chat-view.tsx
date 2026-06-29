import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../../lib/firebase';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  where,
  updateDoc
} from 'firebase/firestore';
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Card } from "../../../components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "../../../components/ui/avatar";
import { 
  Send, 
  Users, 
  MessageSquare, 
  Search, 
  Trash2, 
  Paperclip, 
  Check, 
  CheckCheck, 
  Clock,
  ChevronLeft,
  X,
  Sparkles,
  Smile
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface UserProfile {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  username?: string;
  photoURL: string;
  role: 'admin' | 'supervisor' | 'editor' | 'viewer' | 'user' | 'manager' | 'company';
}

interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string;
  receiverId: string;
  content: string;
  imageUrl?: string;
  createdAt: any;
  readBy?: string[];
}

const PREDEFINED_REPLIES = [
  "سڵاو و ڕێز 🌸",
  "کارێ من تمام بوو 👍",
  "پشکنین هاتە وەرگرتن 🧪",
  "کێشەیەک هەیە د کارى دا ⚠️",
  "ڕاپۆرت ئامادەیە بو چاپکرنێ 📄",
  "تکایە سەرەدانا من بکە ل تاقیگەهێ 🏢"
];

export function ChatView({ currentUserProfile }: { currentUserProfile: UserProfile | null }) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeChatId, setActiveChatId] = useState<string>('general');
  const [activePartner, setActivePartner] = useState<UserProfile | null>(null);
  const [inputText, setInputText] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [userSearchText, setUserSearchText] = useState<string>('');
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentUserId = auth.currentUser?.uid || currentUserProfile?.uid || '';
  const isAuthReady = !!auth.currentUser || !!currentUserProfile;

  // Listen to users list
  useEffect(() => {
    if (!isAuthReady || !currentUserId) return;
    const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
      const uList = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          uid: data.uid || doc.id,
          displayName: data.displayName || data.email?.split('@')[0] || doc.id,
          email: data.email || '',
          username: data.username || '',
          photoURL: data.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${doc.id}`,
          role: data.role || 'user',
          permissions: data.permissions || {}
        } as UserProfile;
      });
      // Include all users in the direct chats list so all registered users are immediately visible, excluding company accounts
      setUsers(uList.filter(u => u.role !== 'company'));
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'users');
    });
    return () => unsub();
  }, [currentUserId, isAuthReady]);

  // Listen to messages for the activeChatId
  useEffect(() => {
    if (!isAuthReady || !currentUserId || !activeChatId) return;
    const messagesQuery = query(
      collection(db, 'messages'),
      where('chatId', '==', activeChatId),
      orderBy('createdAt', 'asc')
    );

    const unsub = onSnapshot(messagesQuery, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as ChatMessage[];
      setMessages(msgs);
      
      // Auto-mark messages as read by adding current userId to readBy if not already there
      msgs.forEach(msg => {
        if (msg.id && (!msg.readBy || !msg.readBy.includes(currentUserId))) {
          const msgRef = doc(db, 'messages', msg.id);
          const currentReadBy = msg.readBy || [];
          updateDoc(msgRef, {
            readBy: [...currentReadBy, currentUserId]
          }).catch(err => console.warn("Could not mark message as read:", err));
        }
      });
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'messages');
    });

    return () => unsub();
  }, [activeChatId, currentUserId, isAuthReady]);

  // Scroll to bottom whenever messages list or image preview changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, imagePreview]);

  const selectChat = (chatId: string, partner: UserProfile | null) => {
    setActiveChatId(chatId);
    setActivePartner(partner);
    setImagePreview(null);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() && !imagePreview) return;

    const textToSend = inputText.trim();
    setInputText('');
    const tempImg = imagePreview;
    setImagePreview(null);

    const senderName = currentUserProfile?.displayName || auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || 'بکارهێنەر';
    const senderPhoto = currentUserProfile?.photoURL || auth.currentUser?.photoURL || '';

    try {
      await addDoc(collection(db, 'messages'), {
        chatId: activeChatId,
        senderId: currentUserId,
        senderName: senderName,
        senderPhoto: senderPhoto,
        receiverId: activePartner ? activePartner.uid : 'general',
        content: textToSend,
        imageUrl: tempImg || null,
        createdAt: serverTimestamp(),
        readBy: [currentUserId]
      });
    } catch (err) {
      toast.error("نامە نەهاتە فرێکرن، بێ زەحمەت دووبارە تاقیکەڤە");
      console.error(err);
    }
  };

  // Convert uploaded image file to compressed Base64 so it securely fits in Firestore
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error("بێ زەحمەت بتنێ وێنەیەک بهەڵبژێرە");
      return;
    }

    if (file.size > 800000) {
      toast.error("فایل گەلەک مەزنە. بێ زەحمەت وێنەیەک بهەڵبژێرە کو قەبارێ وێ کێمتڕ ل 800KB بت");
      return;
    }

    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
      setUploadingImage(false);
    };
    reader.onerror = () => {
      toast.error("شکست ل خاندا وێنەیی");
      setUploadingImage(false);
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteMessage = async (msgId: string) => {
    try {
      await deleteDoc(doc(db, 'messages', msgId));
      toast.success("نامە هاتە ژێبرن");
    } catch (err) {
      toast.error("شکست ل ژێبرنا نامەیێ");
    }
  };

  // Quick action replies
  const handlePredefinedReply = (text: string) => {
    setInputText(text);
  };

  // Filter users lists based on search term
  const filteredUsers = users.filter(u => 
    (u.displayName || '').toLowerCase().includes((userSearchText || '').toLowerCase()) || 
    (u.username && u.username.toLowerCase().includes((userSearchText || '').toLowerCase()))
  );

  const formatMessageTime = (firestoreTimestamp: any) => {
    if (!firestoreTimestamp) return '';
    const date = firestoreTimestamp.toDate ? firestoreTimestamp.toDate() : new Date(firestoreTimestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex flex-1 h-full w-full gap-5 overflow-hidden text-right leading-relaxed" style={{ direction: 'rtl' }}>
      
      {/* Sidebar: Users List */}
      <div className="w-80 h-full flex flex-col bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm shrink-0">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <MessageSquare className="h-4.5 w-4.5 text-primary" />
              سولفە / نامە دگەل بکارهێنەران
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-primary/10 text-primary rounded-full">
              {users.length + 1} ژوور
            </span>
          </div>

          <div className="relative">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input 
              placeholder="ل گەڕیانێ بکە ل بکارهێنەران..." 
              value={userSearchText}
              onChange={(e) => setUserSearchText(e.target.value)}
              className="w-full pr-9 pl-3 h-9 text-xs rounded-xl border-slate-200/60 dark:border-slate-800 focus-visible:ring-primary shadow-none bg-slate-50/50 dark:bg-slate-950"
            />
          </div>
        </div>

        {/* User / Chat Items scroll area */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {/* General Group Chat Button */}
          <button 
            onClick={() => selectChat('general', null)}
            className={cn(
              "w-full flex items-center justify-between p-3 rounded-2xl transition-all duration-200 cursor-pointer group",
              activeChatId === 'general' 
                ? "bg-primary text-white shadow-md shadow-primary/15" 
                : "hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300"
            )}
          >
            <div className="flex items-center gap-3">
              <div className={cn(
                "h-10 w-10 rounded-xl flex items-center justify-center",
                activeChatId === 'general'
                  ? "bg-white/20 text-white"
                  : "bg-primary/5 text-primary dark:bg-primary/10"
              )}>
                <Users className="h-5 w-5" />
              </div>
              <div className="text-right">
                <p className="text-xs font-black">چەتا گشتی (هەمی)</p>
                <p className={cn(
                  "text-[10px]",
                  activeChatId === 'general' ? "text-white/85" : "text-slate-400 dark:text-slate-500"
                )}>بیروڕایێن گشتی یێن تاقیگەهێ</p>
              </div>
            </div>
            {activeChatId !== 'general' && (
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            )}
          </button>

          {/* Separator */}
          <div className="px-3 py-2">
            <h3 className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">نامێن تایبەت</h3>
          </div>

          {/* DM Users List */}
          {loading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">بارکرنا لیستا بکارهێنەران...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">چ بهکارهێنهڕ نههاتنه دیتن</div>
          ) : (
            filteredUsers.map(user => {
              const dmId = [currentUserId, user.uid].sort().join('_');
              const isSelected = activeChatId === dmId;

              return (
                <button 
                  key={user.id}
                  onClick={() => selectChat(dmId, user)}
                  className={cn(
                    "w-full flex items-center justify-between p-3 rounded-2xl transition-all duration-200 cursor-pointer relative",
                    isSelected 
                      ? "bg-primary text-white shadow-md shadow-primary/15" 
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="h-9 w-9 rounded-xl border border-slate-100 dark:border-slate-800">
                        <AvatarImage src={user.photoURL} />
                        <AvatarFallback className={cn(
                          "text-xs font-black uppercase text-white",
                          isSelected ? "bg-white/10" : "bg-primary"
                        )}>
                          {user.displayName?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="absolute bottom-[-2px] right-[-2px] block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 shadow-sm" />
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black">
                        {user.displayName}
                        {user.uid === currentUserId && <span className="text-[10px] font-bold text-primary mr-1.5">(ئەز)</span>}
                      </p>
                      <p className={cn(
                        "text-[10px] uppercase font-bold",
                        isSelected ? "text-white/85" : "text-primary dark:text-primary-foreground/80"
                      )}>
                        {user.role === 'admin' ? 'رێڤەبەرێ سیستەمی' : user.role === 'supervisor' ? 'سەرپەرشتیار' : user.role === 'manager' ? 'رێڤەبەر ناڤباری' : 'تەکنیکار'}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 h-full flex flex-col bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        
        {/* Chat Header */}
        <div className="h-16 px-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/20 dark:bg-transparent">
          <div className="flex items-center gap-3.5">
            {activePartner ? (
              <>
                <div className="relative">
                  <Avatar className="h-9.5 w-9.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <AvatarImage src={activePartner.photoURL} />
                    <AvatarFallback className="bg-primary text-white text-xs font-black uppercase">
                      {activePartner.displayName?.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute bottom-[-1px] right-[-1px] block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-950" />
                </div>
                <div className="text-right">
                  <h3 className="text-xs font-black text-slate-800 dark:text-slate-100">{activePartner.displayName}</h3>
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    دەرهێنا نامێن تایبەت • {activePartner.role === 'admin' ? 'رێڤەبەرێ سیستەمی' : activePartner.role === 'supervisor' ? 'سەرپەرشتیار' : activePartner.role === 'manager' ? 'رێڤەبەر ناڤباری' : 'تەکنیکار'}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="h-9.5 w-9.5 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Users className="h-5 w-5" />
                </div>
                <div className="text-right">
                  <h3 className="text-xs font-black text-slate-800 dark:text-slate-100">ژوورا گشتی یا تاقیگەهێ</h3>
                  <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    هەمی کارمەند د شێن نامەکا بنڤیسن یان ببینن
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] font-black text-emerald-500">ل سەر هێلێ</span>
          </div>
        </div>

        {/* Message Feeds Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/30 dark:bg-slate-950/20 custom-scrollbar space-y-4">
          
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400 space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-400">
                <MessageSquare className="h-6 w-6 stroke-[1.6]" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">چ نامە ل ڤێرە نینن</p>
                <p className="text-[10px] text-slate-400">سڵاڤەکێ بنێرە بۆ دەستپێکرنا دانوستاندنێ!</p>
              </div>
            </div>
          ) : (
            messages.map((message) => {
              const isMine = message.senderId === currentUserId;
              const isAdminUser = currentUserProfile?.role === 'admin' || currentUserProfile?.email?.toLowerCase() === 'labzakho7@gmail.com';

              return (
                <div 
                  key={message.id}
                  className={cn(
                    "flex gap-3 max-w-[80%]",
                    isMine ? "float-right clear-both flex-row-reverse" : "float-left clear-both flex-row"
                  )}
                >
                  {/* Photo shown on general chat for other users */}
                  {!isMine && activeChatId === 'general' && (
                    <Avatar className="h-8 w-8 rounded-lg border border-slate-200 mt-1 self-start shrink-0">
                      <AvatarImage src={message.senderPhoto} />
                      <AvatarFallback className="bg-primary text-white text-[10px] font-black">
                        {message.senderName?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                  )}

                  <div className="space-y-1">
                    {/* Participant Header name in General Group Chat */}
                    {!isMine && activeChatId === 'general' && (
                      <p className="text-[9px] font-black text-primary px-1 select-none">{message.senderName}</p>
                    )}

                    <div className="relative group/msg">
                      <div 
                        dir="auto"
                        className={cn(
                          "px-4 py-2.5 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.02)] text-xs font-medium relative whitespace-pre-wrap break-words text-start",
                          isMine 
                            ? "bg-slate-900 text-white rounded-tr-none dark:bg-primary dark:text-white" 
                            : "bg-white text-slate-800 rounded-tl-none border border-slate-100 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-800"
                        )}
                      >
                        {/* Display attached image if exists */}
                        {message.imageUrl && (
                          <div className="mb-2 max-w-sm rounded-xl overflow-hidden border border-black/10 dark:border-white/10">
                            <img 
                              src={message.imageUrl} 
                              alt="نمونهیا وێنەیی" 
                              className="max-h-60 w-full object-cover" 
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}

                        <span className="leading-relaxed">{message.content}</span>
                        
                        {/* Message meta block */}
                        <div className="flex items-center justify-end gap-1.5 mt-1.5 select-none text-[8px] opacity-75">
                          <span>{formatMessageTime(message.createdAt)}</span>
                          
                          {/* Read/sent tick marks for own messages */}
                          {isMine && (
                            message.readBy && message.readBy.length > 1 ? (
                              <CheckCheck className="h-3 w-3 text-emerald-400 shrink-0" />
                            ) : (
                              <Check className="h-3 w-3 text-slate-350 shrink-0" />
                            )
                          )}
                        </div>
                      </div>

                      {/* Delete Trigger on hover for own messages, or if current user is admin */}
                      {(isMine || isAdminUser) && (
                        <button 
                          onClick={() => handleDeleteMessage(message.id)}
                          className={cn(
                            "absolute top-1/2 -translate-y-1/2 opacity-0 group-hover/msg:opacity-100 transition-opacity p-1.5 rounded-lg bg-pink-50 text-pink-600 hover:bg-pink-100 dark:bg-slate-850 dark:text-pink-400 dark:hover:bg-slate-800 cursor-pointer shadow-sm",
                            isMine ? "right-full -mr-2" : "left-full -ml-2"
                          )}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggestion Replies */}
        <div className="px-5 py-2.5 bg-slate-50/50 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 whitespace-nowrap flex items-center gap-1.5 select-none">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            بەرسڤێن ئامادە:
          </span>
          <div className="flex items-center gap-1.5">
            {PREDEFINED_REPLIES.map((reply, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePredefinedReply(reply)}
                className="text-[10px] font-bold px-2.5 py-1 bg-white hover:bg-slate-150 border border-slate-200/55 dark:bg-slate-800 dark:border-slate-700/60 dark:hover:bg-slate-705 text-slate-600 dark:text-slate-300 rounded-xl transition duration-150 whitespace-nowrap cursor-pointer shadow-none"
              >
                {reply}
              </button>
            ))}
          </div>
        </div>

        {/* Chat input box and controllers */}
        <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          
          {/* File item attachment indicator */}
          <AnimatePresence>
            {imagePreview && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="mb-3.5 p-2 bg-slate-50 dark:bg-slate-950 border border-slate-200/40 dark:border-slate-850 rounded-2xl flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl overflow-hidden border border-slate-200 bg-white">
                    <img src={imagePreview} alt="پێشپیشاندان" className="h-full w-full object-cover" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-800 dark:text-slate-200">وێنەگرتنەک هاتە پێنووسکرن</p>
                    <p className="text-[9px] text-slate-400">ئامادەیە بۆ فرێکرنێ دگەل کورتێ بڕیارێ</p>
                  </div>
                </div>
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="icon" 
                  className="h-8 w-8 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  onClick={() => setImagePreview(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center gap-2">
            {/* Image clip attachment trigger */}
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleImageUpload}
              accept="image/*"
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={uploadingImage}
              onClick={() => fileInputRef.current?.click()}
              className="h-11 w-11 rounded-2xl border-slate-200/60 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-400 hover:text-primary shrink-0 transition-colors cursor-pointer"
              title="زێدەکرنا وێنەی"
            >
              <Paperclip className="h-4.5 w-4.5 text-slate-500" />
            </Button>

            {/* Input keyboard feed */}
            <Input 
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="پەیامەکێ بنڤیسە..."
              dir="auto"
              className="flex-1 h-11 px-4 text-xs font-medium rounded-2xl border-slate-200/60 dark:border-slate-800 focus-visible:ring-primary shadow-none bg-slate-50/50 dark:bg-slate-950 text-right"
            />

            {/* Send submit arrow button */}
            <Button
              type="submit"
              disabled={!inputText.trim() && !imagePreview}
              className="h-11 px-5 rounded-2xl bg-primary hover:bg-primary/95 text-white font-black flex items-center justify-center gap-1.5 shrink-0 shadow-md shadow-primary/10 transition-transform active:scale-95 cursor-pointer"
            >
              <span>فرێکرن</span>
              <Send className="h-3.5 w-3.5 transform -rotate-90 stroke-[2.2]" />
            </Button>
          </div>
        </form>

      </div>
    </div>
  );
}
