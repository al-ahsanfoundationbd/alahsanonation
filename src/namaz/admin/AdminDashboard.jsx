import { Card } from "../components/ui";
import { useNamaz } from "../context/NamazContext";

// Full Super Admin control panel is added in the admin commit.
const AdminDashboard = () => {
  const { t } = useNamaz();
  return <Card><h2 className="text-xl font-bold">{t("navAdmin")}</h2></Card>;
};
export default AdminDashboard;
