import { useCallback, useEffect, useState } from "react";
import { useNamaz } from "../context/NamazContext";
import { Button, Card, SectionTitle } from "../components/ui";

const Inbox = () => {
  const { t, user, supabase, refreshUnread, unread } = useNamaz();
  const [items, setItems] = useState([]);
  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const { data } = await supabase.from("in_app_notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    setItems(data || []);
  }, [supabase, user]);
  useEffect(() => { load(); }, [load, unread]);
  const mark = async (ids) => { await supabase.rpc("mark_notifications_read", { _ids: ids }); await load(); refreshUnread(); };
  if (!user) return null;
  return (
    <Card>
      <SectionTitle right={items.some((i) => !i.read_at) && <Button variant="outline" onClick={() => mark(null)}>{t("markAllRead")}</Button>}>{t("inboxTitle")}</SectionTitle>
      {items.length === 0 ? <p className="text-sm text-gray-500">{t("noNotifications")}</p> : (
        <ul className="divide-y divide-gray-100 dark:divide-slate-700">
          {items.map((n) => (
            <li key={n.id} className={`flex items-start justify-between gap-3 py-3 ${n.read_at ? "opacity-70" : ""}`}>
              <div>
                <p className="font-medium">{!n.read_at && <span className="me-2 inline-block h-2 w-2 rounded-full bg-primary" aria-label={t("unread")} />}{n.title}</p>
                <p className="text-sm text-gray-600 dark:text-slate-300">{n.body}</p>
                <p className="mt-1 text-xs text-gray-400">{new Date(n.created_at).toLocaleString()}</p>
              </div>
              {!n.read_at && <Button variant="ghost" onClick={() => mark([n.id])}>{t("markRead")}</Button>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
export default Inbox;
