export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f5f8fd] dark:bg-brand-navy-deep">
      {children}
    </div>
  );
}
