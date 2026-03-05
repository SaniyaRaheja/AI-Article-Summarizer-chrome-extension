document.getElementById("Summarize").addEventListener("click", () => {
    const resultDiv = document.getElementById("result");
    const summaryType = document.getElementById("summary-type").value;

    resultDiv.innerHTML = '<div class="loader"></div>';

    chrome.storage.sync.get(["geminiApiKey"], ({ geminiApiKey }) => {

        if (!geminiApiKey) {
            resultDiv.textContent = "No API key set. Click the gear icon to add one.";
            return;
        }

        chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {

            chrome.tabs.sendMessage(
                tab.id,
                { type: "GET_ARTICLE_TEXT" },
                async (response) => {

                    if (chrome.runtime.lastError) {
                        resultDiv.textContent =
                            "Cannot access this page. Try summarizing a normal article page.";
                        return;
                    }

                    if (!response || !response.text) {
                        resultDiv.textContent =
                            "No readable article text was found.";
                        return;
                    }

                    const text = response.text;

                    try {
                        const summary =
                            await getGeminiSummary(text, summaryType, geminiApiKey);
                        resultDiv.textContent = summary;
                    } catch (error) {
                        resultDiv.textContent =
                            "Error occurred while fetching summary.";
                    }
                }
            );

        });

    });
});

async function getGeminiSummary(rawtext,summaryType,apiKey){
    const max = 20000;
    const text=rawtext.length > max ? rawtext.slice(0, max)+"...": rawtext;
    
    const promtMap={
        brief:`Summarize the following text briefly: \n\n ${text}`,
        detailed:`Summarize the following text in detail: \n\n ${text}`,
        bullets:`Summarize the following text in bullet points: (Start each line with a dash): \n\n ${text}`,
    }

    const prompt= promtMap[summaryType] || promtMap["brief"];
    const response= await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,{
        method:"POST",
        headers:{
            "Content-Type":"application/json"
        },
        body: JSON.stringify({
            contents: [{
                parts: [
                    { text: prompt }
                ]
            }],
        })
    });

    if(!response.ok){
        const {error}= await response.json();
        console.error("Gemini API error:",error);
        throw new Error("API request failed");
    }

    const data= await response.json();
    const summary=data.candidates?.[0]?.content?.parts?.[0]?.text ?? "No summary generated";
    return summary;
}

document.getElementById("copy-btn").addEventListener("click",()=>{
    const summary=document.getElementById("result").textContent;
    if(!summary) return;
    navigator.clipboard.writeText(summary).then(()=>{
        const btn=document.getElementById("copy-btn");
        const originalText=btn.textContent;
        btn.textContent="Copied!";
        setTimeout(()=>btn.textContent=originalText,2000);
        
    }).catch((err)=>{
        console.error("Failed to copy summary:",err);
    });
})


