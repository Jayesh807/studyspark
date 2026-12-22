import { IndianRupee, Link2, MessageCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Fields, QrKind } from "@/lib/tools/qr-code";

const tabs = [
  ["upi", "UPI Payment", IndianRupee],
  ["text", "Link / Text", Link2],
  ["whatsapp", "WhatsApp", MessageCircle],
] as const;

const field = "mt-2 block w-full min-w-0 rounded-xl border border-border bg-background/60 px-3.5 py-3 text-base font-normal outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/15 sm:text-sm";
const group = "space-y-4 pt-4 text-sm font-medium [&_label]:block";

export function Inputs({ kind, fields, select, update }: {
  kind: QrKind;
  fields: Fields;
  select: (kind: QrKind) => void;
  update: (values: Partial<Fields>) => void;
}) {
  function bind(key: keyof Fields) {
    return {
      value: fields[key],
      autoComplete: "off",
      spellCheck: false,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        update({ [key]: e.target.value }),
    };
  }

  return (
    <Tabs value={kind} onValueChange={v => select(v as QrKind)}>
      <TabsList aria-label="QR code type" className="grid h-auto w-full grid-cols-3 gap-1 rounded-2xl p-1">
        {tabs.map(([id, title, Icon]) => (
          <TabsTrigger key={id} value={id}
            className="h-auto min-w-0 flex-col gap-1.5 rounded-xl px-1 py-3 text-[10px] sm:text-xs font-semibold data-[state=active]:bg-indigo-600 data-[state=active]:text-white dark:data-[state=active]:bg-indigo-600">
            <Icon /> {title}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="upi" className={group}>
        <label>UPI ID<input className={field} {...bind("upi")} placeholder="name@bank" maxLength={100} autoCapitalize="none" /></label>
        <label>Payee name<input className={field} {...bind("name")} placeholder="Name on the account" maxLength={100} /></label>
        <label>Amount (INR) · optional<input className={field} {...bind("amount")} inputMode="decimal" placeholder="Leave blank to let the payer choose" maxLength={16} /></label>
        <label>Note · optional<input className={field} {...bind("note")} placeholder="What is this payment for?" maxLength={120} /></label>
        <p className="text-xs font-normal leading-relaxed text-muted-foreground">Check the UPI ID and scan with your payment app before sharing. This tool cannot verify the account.</p>
      </TabsContent>
      <TabsContent value="text" className={group}>
        <label>Website URL or plain text
          <textarea className={field} {...bind("text")} maxLength={3000} rows={6} autoCapitalize="none" placeholder="https://studysparks.cloud or your message" />
        </label>
        <p className="text-xs font-normal text-muted-foreground">Include https:// to open a website directly. Other text is encoded as entered.</p>
      </TabsContent>
      <TabsContent value="whatsapp" className={group}>
        <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
          <label>Country code<input className={field} {...bind("country")} type="tel" maxLength={4} /></label>
          <label>Phone number<input className={field} {...bind("phone")} type="tel" placeholder="98765 43210" maxLength={24} /></label>
        </div>
        <label>Pre-filled message · optional<textarea className={field} {...bind("message")} rows={4} maxLength={700} placeholder="Hi! I'd like to know more." /></label>
        <p className="text-xs font-normal text-muted-foreground">Scanning opens a WhatsApp chat. The sender chooses whether to send the message.</p>
      </TabsContent>
    </Tabs>
  );
}
