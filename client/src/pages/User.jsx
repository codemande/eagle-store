import Seo from "../seo/Seo";
function User() {
  return(
    <div style={{display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", height:"100vh"}}>
      <Seo title="Account" description="Your Eagle Store account." noindex />
      <h1 style={{marginBottom:"20px"}}>USER DASHBOARD</h1>
      <p>STAY TUNED, Jason is coding 😉</p>
    </div>
  )
}

export default User;