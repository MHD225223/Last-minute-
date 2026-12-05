import type { Metadata } from "next";
import "../resources.css";

export const metadata: Metadata = { title: "Sources & privacy" };
const sources = [
  ["Transfer equivalencies", "CUNY Transfer Explorer publishes how a course taken at a host college is recognized at the home college. Read the full rule for combinations and conditions.", "https://explorer.cuny.edu/course-transfer", "CUNY Transfer Explorer"],
  ["Sections and seats", "A listing is a time-stamped observation of the term, meeting and seat status shown by CUNY. Check it again when you register.", "https://globalsearch.cuny.edu/CFGlobalSearchTool/search.jsp", "CUNY Global Search"],
  ["Degree progress", "A proposed semester plan depends on the requirements, course statuses, and prerequisites you review. Your college evaluates degree completion.", "https://www.cuny.edu/about/administration/offices/cis/degreeworks/", "CUNY DegreeWorks"],
  ["College approval", "Your home college evaluates the ePermit request. After approval, you must register with the host college.", "https://www.cuny.edu/about/administration/offices/registrar/resources/epermit/", "CUNY University Registrar"],
];
export default function Sources() {
  return <main id="main" className="container resource-page">
    <header className="page-head"><h1>Sources & privacy</h1><p>See where a recommendation comes from and which decisions belong to your college.</p></header>
    <div className="sources-list">{sources.map(([title,copy,url,label]) => <section key={title} className="panel"><h2>{title}</h2><p>{copy}</p><a href={url} className="source-link">{label}</a></section>)}</div>
    <section className="panel"><h2>Your information</h2><p>Your PDF opens in this browser. Only the academic fields you review and their source notes are saved in this tab. Choose <strong>Clear record</strong> in My degree path to erase them. Your saved semester stores public class identifiers and transfer-rule references in this browser.</p><p>You choose which academic information to share with AI. Trip planning uses the starting point and destination you submit. The finder can use a trip summary you save for up to 30 minutes.</p></section>
    <section id="photography" className="panel"><h2>Campus photograph</h2><p>Shepard Hall, City College of New York, photographed by Su &amp; Soe. The image is resized, cropped for the workspace, and displayed with a color overlay. <a href="https://commons.wikimedia.org/wiki/File:Shepard_Hall.JPG">Original photograph</a> · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a></p></section>
  </main>;
}
