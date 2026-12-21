/** Page /connexion : formulaire de connexion (la logique est dans le hook useAuthForm). */
import AuthForm from '../../components/AuthForm.jsx';
export default async function Page({ searchParams }) {
  const { retour } = await searchParams;
  return <AuthForm mode="login" retour={retour} />;
}
