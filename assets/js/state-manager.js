// This file will contain the JavaScript for state.html and compare.html
document.addEventListener('DOMContentLoaded', () => {
    const API_URL = 'api.php';

    // State management for state.html
    if (document.getElementById('export-btn')) {
        const exportBtn = document.getElementById('export-btn');
        const importBtn = document.getElementById('import-btn');
        const jsonDataField = document.getElementById('json-data-field');

        exportBtn.addEventListener('click', async () => {
            try {
                const response = await fetch(API_URL);
                if (!response.ok) throw new Error('Failed to fetch current state');
                const data = await response.json();
                jsonDataField.value = JSON.stringify(data, null, 2);
                alert('Data exported to the text field successfully.');
            } catch (error) {
                alert(`Error exporting data: ${error.message}`);
            }
        });

        importBtn.addEventListener('click', async () => {
            const jsonData = jsonDataField.value;
            if (!jsonData.trim()) {
                alert('Text field is empty. Please export data first or paste JSON data to import.');
                return;
            }

            if (!confirm('Are you sure you want to overwrite the entire database with the content of the text field? This action cannot be undone.')) {
                return;
            }

            try {
                const importedData = JSON.parse(jsonData);

                // Basic validation: check if it's an array
                if (!Array.isArray(importedData)) {
                    throw new Error("Invalid JSON format. The root element must be an array.");
                }

                const response = await fetch(`${API_URL}?replace=true`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(importedData)
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
                }

                alert('Database imported successfully!');
            } catch (error) {
                alert(`Error importing data: ${error.message}`);
            }
        });
    }

    // Comparison logic for compare.html
    if (document.getElementById('compare-btn')) {
        const compareBtn = document.getElementById('compare-btn');
        const fileA_El = document.getElementById('file-a');
        const fileB_El = document.getElementById('file-b');
        const diffOutputEl = document.getElementById('diff-output');
        const diffPreEl = diffOutputEl.querySelector('pre');

        compareBtn.addEventListener('click', async () => {
            const fileA = fileA_El.files[0];
            const fileB = fileB_El.files[0];

            if (!fileA || !fileB) {
                alert('Please select both files to compare.');
                return;
            }

            const textA = await fileA.text();
            const textB = await fileB.text();

            // Simple text-based diff for now. A more advanced implementation
            // would parse the JSON and compare objects.
            const { diffLines } = createDiff(textA, textB);

            diffPreEl.innerHTML = ''; // Clear previous diff
            diffLines.forEach(line => {
                const span = document.createElement('span');
                span.textContent = line.value;
                if (line.added) {
                    span.className = 'diff-added';
                } else if (line.removed) {
                    span.className = 'diff-removed';
                }
                diffPreEl.appendChild(span);
            });

            diffOutputEl.classList.remove('hidden');
        });

        // Basic diff implementation (for demonstration)
        // This is a simplified version of the Myers diff algorithm.
        function createDiff(oldStr, newStr) {
            const oldLines = oldStr.split('\n');
            const newLines = newStr.split('\n');
            const diffLines = [];

            const maxLen = Math.max(oldLines.length, newLines.length);
            for(let i=0; i < maxLen; i++) {
                if (oldLines[i] !== newLines[i]) {
                    if (oldLines[i] !== undefined) {
                        diffLines.push({ value: `- ${oldLines[i]}\n`, removed: true });
                    }
                    if (newLines[i] !== undefined) {
                        diffLines.push({ value: `+ ${newLines[i]}\n`, added: true });
                    }
                } else {
                     diffLines.push({ value: `  ${oldLines[i]}\n` });
                }
            }
            return { diffLines };
        }
    }
});
