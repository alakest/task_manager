document.addEventListener('DOMContentLoaded', () => {
    // The tasks array is now a cache of the server-side data.
    let tasks = [];
    const API_URL = 'api.php';


    const taskListEl = document.getElementById('task-list');
    const taskDetailsContainerEl = document.getElementById('task-details-container');
    const taskDetailsEl = document.getElementById('task-details');
    const placeholderEl = document.getElementById('placeholder');

    let selectedTaskId = null;
    let isEditingTags = false;
    let editingNoteId = null;
    let isEditingNotes = false;
    let isEditingDueDate = false;
    let isEditingDueTime = false;
    let isEditingTitle = false;
    let isEditingTypes = false;
    let isSelectingIcon = false;
    let availableIcons = [];
    let availableTypes = [];
    const expandedGroups = new Set(['Development', 'Design']);

    // --- API HELPER FUNCTIONS ---
    const api = {
        async getIcons() {
            try {
                const response = await fetch(`${API_URL}?action=get_icons`);
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error("Failed to fetch icons:", error);
                return [];
            }
        },
        async getConfig() {
            try {
                const response = await fetch(`${API_URL}?action=get_config`);
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error("Failed to fetch config:", error);
                return { task_types: [] };
            }
        },
        async updateConfig(newConfig) {
            try {
                const response = await fetch(`${API_URL}?action=update_config`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newConfig)
                });
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error("Failed to update config:", error);
                return null;
            }
        },
        async getTasks() {
            try {
                const response = await fetch(API_URL);
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                const result = await response.json();
                return result;
            } catch (error) {
                console.error("Failed to fetch tasks:", error);
                placeholderEl.innerHTML = `<div class="text-center text-red-600">Failed to load tasks. Make sure the PHP server is running and has no errors.</div>`;
                return [];
            }
        },
        async createTask(data) {
            try {
                const response = await fetch(API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error("Failed to create task:", error);
                alert(`Error creating task: ${error.message}`);
                return null;
            }
        },
        async updateTask(taskId, data) {
            try {
                const response = await fetch(`${API_URL}?id=${taskId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                return await response.json();
            } catch (error) {
                console.error(`Failed to update task ${taskId}:`, error);
                alert(`Error saving task: ${error.message}`);
                return null;
            }
        }
    };

    // --- Main Application Logic ---

    // This function syncs the local cache with the updated task from the server
    const updateLocalTask = (updatedTask) => {
        const index = tasks.findIndex(t => t.id === updatedTask.id);
        if (index !== -1) {
            tasks[index] = updatedTask;
        }
    };

    // --- RENDER FUNCTIONS (These remain largely the same) ---

    const renderTaskList = () => {
        taskListEl.innerHTML = '';
         const parseDateAsLocal = (dateString) => {
            if (!dateString) return null;
            const [year, month, day] = dateString.split('-').map(Number);
            return new Date(year, month - 1, day);
        };
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const friday = new Date(today);
        friday.setDate(today.getDate() + (5 - today.getDay() + 7) % 7);
        const tasksDueToday = tasks.filter(task => {
            const taskDueDate = parseDateAsLocal(task.dueDate);
            if (!taskDueDate) return false;
            return taskDueDate.valueOf() === today.valueOf();
        });
        const tasksDueThisWeek = tasks.filter(task => {
            const taskDueDate = parseDateAsLocal(task.dueDate);
            if (!taskDueDate) return false;
            return taskDueDate > today && taskDueDate <= friday;
        });
        const renderTaskItem = (task) => {
            const isSelected = task.id === selectedTaskId;
            const iconPath = `assets/icons/${task.icon}`;
            return `
                <div class="task-item flex items-center justify-between p-3 my-1 rounded-lg cursor-pointer border-l-4 ${isSelected ? 'bg-sky-50 border-sky-500 shadow-sm' : 'border-transparent hover:bg-slate-100'}" data-id="${task.id}">
                    <div class="flex items-start" data-role="task-content">
                        <div class="flex-shrink-0 mr-3 mt-1">
                            <img src="${iconPath}" class="h-6 w-6 text-slate-500" alt="${task.type} icon">
                        </div>
                        <div class="flex-grow min-w-0">
                            <h3 class="font-semibold truncate ${task.completed ? 'line-through text-slate-500' : 'text-slate-800'}">${task.name}</h3>
                            <p class="text-sm text-slate-600 truncate">${task.summary}</p>
                        </div>
                    </div>
                    <input type="checkbox" data-id="${task.id}" ${task.completed ? 'checked' : ''} class="form-checkbox h-5 w-5 rounded text-sky-600 focus:ring-sky-500 ml-4 flex-shrink-0 cursor-pointer">
                </div>`;
        };
        let html = '';
        if (tasksDueToday.length > 0) {
            html += `<div class="py-1 px-2"><h3 class="font-bold text-rose-600 text-md mb-1">By end of day</h3>${tasksDueToday.map(renderTaskItem).join('')}<hr class="my-3"></div>`;
        }
        if (tasksDueThisWeek.length > 0) {
             html += `<div class="py-1 px-2"><h3 class="font-bold text-amber-600 text-md mb-1">By end of week</h3>${tasksDueThisWeek.map(renderTaskItem).join('')}<hr class="my-3"></div>`;
        }
        const groupedTasks = tasks.reduce((acc, task) => {
            if (!acc[task.type]) acc[task.type] = [];
            acc[task.type].push(task);
            return acc;
        }, {});
        for (const type in groupedTasks) {
            const isExpanded = expandedGroups.has(type);
            const groupTasks = groupedTasks[type];
            html += `<div class="py-1"><div data-group-type="${type}" class="flex items-center justify-between p-2 rounded-lg cursor-pointer hover:bg-slate-100"><div class="flex items-center"><svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 mr-2 text-slate-500 transform transition-transform ${isExpanded ? 'rotate-90' : ''}" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" /></svg><h3 class="font-bold text-slate-800 text-md">${type}</h3></div><span class="text-sm font-medium bg-slate-200 text-slate-600 rounded-full px-2 py-0.5">${groupTasks.length}</span></div><div class="pl-4 ${isExpanded ? '' : 'hidden'}">${groupTasks.map(renderTaskItem).join('')}</div></div>`;
        }
        taskListEl.innerHTML = html;
    };

    const renderTaskDetails = (taskId) => {
        const task = tasks.find(t => t.id === taskId);
        if (!task) {
            placeholderEl.style.display = 'flex';
            taskDetailsEl.style.display = 'none';
            return;
        }
        placeholderEl.style.display = 'none';
        taskDetailsEl.style.display = 'block';
        const priorityColors = { 'High': 'bg-rose-100 text-rose-800', 'Medium': 'bg-amber-100 text-amber-800', 'Low': 'bg-sky-100 text-sky-800' };
        const statusColors = { 'Open': 'bg-blue-100 text-blue-800', 'On Hold': 'bg-gray-100 text-gray-800', 'Done': 'bg-emerald-100 text-emerald-800', 'Canceled': 'bg-red-100 text-red-800' };

        const iconPath = `assets/icons/${task.icon}`;
        const iconHtml = isSelectingIcon
            ? `<div class="p-2 bg-slate-100 rounded-lg">
                    <div class="grid grid-cols-6 gap-2">
                        ${availableIcons.map(icon => `<img src="assets/icons/${icon}" class="h-8 w-8 p-1 rounded-md hover:bg-slate-200 cursor-pointer" data-icon-name="${icon}">`).join('')}
                    </div>
                    <button id="cancel-icon-select" class="w-full mt-2 px-3 py-1 text-xs font-medium text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-md">Cancel</button>
               </div>`
            : `<img src="${iconPath}" id="task-icon" class="h-8 w-8 cursor-pointer" alt="${task.type} icon">`;

        const titleHtml = isEditingTitle
            ? `<div>
                    <input type="text" id="title-input" class="text-2xl font-bold text-slate-800 border-b-2 border-sky-500 focus:outline-none w-full" value="${task.name}">
                    <div class="flex items-center gap-2 mt-2 justify-end">
                        <button id="cancel-title-btn" class="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button>
                        <button id="save-title-btn" class="px-3 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button>
                    </div>
                </div>`
            : `<h2 id="task-title" class="text-2xl font-bold text-slate-800 cursor-pointer">${task.name}</h2>`;

        const typeHtml = isEditingTypes
            ? `<div>
                    <input type="text" id="types-input" class="w-full p-1 border border-slate-300 rounded-md shadow-sm text-sm" value="${availableTypes.join(', ')}">
                    <div class="flex items-center gap-2 mt-2 justify-end">
                        <button id="cancel-types-btn" class="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button>
                        <button id="save-types-btn" class="px-2 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button>
                    </div>
                </div>`
            : `<p id="task-type" class="text-md font-semibold mt-0.5 cursor-pointer">${task.type}</p>`;

        taskDetailsEl.innerHTML = `<div class="space-y-6"><div><div class="flex items-start"><div class="flex-shrink-0 mr-4 mt-1">${iconHtml}</div><div>${titleHtml}<p class="text-md text-slate-600">${task.summary}</p></div></div></div><div class="grid grid-cols-2 sm:grid-cols-5 gap-4 p-4 bg-slate-50 rounded-lg border border-slate-200"><div><h4 id="type-label" class="text-sm font-medium text-slate-500 cursor-pointer">Type</h4>${typeHtml}</div><div><h4 class="text-sm font-medium text-slate-500">Status</h4><span id="status-badge" class="text-sm font-medium px-2.5 py-0.5 rounded-full cursor-pointer ${statusColors[task.status] || ''}">${task.status}</span></div><div><h4 class="text-sm font-medium text-slate-500">Priority</h4><span id="priority-badge" class="text-sm font-medium px-2.5 py-0.5 rounded-full cursor-pointer ${priorityColors[task.priority] || ''}">${task.priority}</span></div><div><h4 class="text-sm font-medium text-slate-500">Due Date</h4><div id="due-date-wrapper" class="mt-0.5"></div></div><div><h4 class="text-sm font-medium text-slate-500">Due Time</h4><div id="due-time-wrapper" class="mt-0.5"></div></div></div><div id="tags-section-wrapper"></div><div id="notes-section-wrapper"></div></div>`;

        if (isEditingTitle) document.getElementById('title-input')?.focus();
        if (isEditingTypes) document.getElementById('types-input')?.focus();

        renderDueDate(task);
        renderDueTime(task);
        renderTagsSection(task);
        renderNotesSection(task);
    };

    const tagColors=['bg-sky-100 text-sky-800','bg-emerald-100 text-emerald-800','bg-rose-100 text-rose-800','bg-violet-100 text-violet-800','bg-amber-100 text-amber-800','bg-slate-200 text-slate-700','bg-indigo-100 text-indigo-800','bg-pink-100 text-pink-800'];
    const getTagColor=(tag)=>{let hash=0;for(let i=0;i<tag.length;i++){hash=tag.charCodeAt(i)+((hash<<5)-hash);}const index=Math.abs(hash%tagColors.length);return tagColors[index];};
    const renderDueDate=(task)=>{const wrapper=document.getElementById('due-date-wrapper');if(!wrapper)return;if(isEditingDueDate){wrapper.innerHTML=`<div><input type="date" id="due-date-input" class="w-full p-1 border border-slate-300 rounded-md shadow-sm text-sm" value="${task.dueDate}"><div class="flex items-center gap-2 mt-2 justify-end"><button id="cancel-due-date-btn" class="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button><button id="save-due-date-btn" class="px-2 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button></div></div>`;}else{wrapper.innerHTML=`<p id="due-date-text" class="text-md font-semibold cursor-pointer">${task.dueDate||'Not set'}</p>`;}};
    const renderDueTime=(task)=>{const wrapper=document.getElementById('due-time-wrapper');if(!wrapper)return;if(isEditingDueTime){wrapper.innerHTML=`<div><input type="time" id="due-time-input" class="w-full p-1 border border-slate-300 rounded-md shadow-sm text-sm" value="${task.dueTime}"><div class="flex items-center gap-2 mt-2 justify-end"><button id="cancel-due-time-btn" class="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button><button id="save-due-time-btn" class="px-2 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button></div></div>`;}else{wrapper.innerHTML=`<p id="due-time-text" class="text-md font-semibold cursor-pointer">${task.dueTime||'Not set'}</p>`;}};
    const renderTagsSection=(task)=>{const wrapper=document.getElementById('tags-section-wrapper');if(!wrapper)return;if(isEditingTags){const tagsAsString=task.tags.map(t=>`#${t}`).join(' ');wrapper.innerHTML=`<div><h4 class="text-md font-medium text-slate-700 mb-2">Edit Tags</h4><input type="text" id="tags-input" class="w-full p-2 bg-white border border-slate-300 rounded-lg shadow-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" value="${tagsAsString}" placeholder="e.g. #API #Frontend"><div class="flex items-center justify-end gap-2 mt-2"><button id="cancel-tags-btn" class="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Cancel</button><button id="save-tags-btn" class="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors">Save Tags</button></div></div>`;document.getElementById('tags-input')?.focus();}else{wrapper.innerHTML=`<div><h4 id="tags-heading" class="text-md font-medium text-slate-700 mb-2 cursor-pointer hover:text-sky-600">Tags</h4><div class="flex flex-wrap gap-2">${task.tags&&task.tags.length>0?task.tags.map(tag=>`<span class="bg-slate-200 text-slate-700 text-xs font-medium px-2.5 py-1 rounded-full ${getTagColor(tag)}">${tag}</span>`).join(''):'<p class="text-sm text-slate-500">No tags. Click heading to add.</p>'}</div></div>`;}};
    const renderNotesSection=(task)=>{const wrapper=document.getElementById('notes-section-wrapper');if(!wrapper)return;if(isEditingNotes){const notesSeparator='\n\n----------------------------------------\n\n';const notesAsString=task.notes.map(note=>`Date: ${note.date}\n${note.text}`).join(notesSeparator);wrapper.innerHTML=`<div><h4 class="text-md font-medium text-slate-700 mb-2">Edit All Notes</h4><textarea id="notes-input-bulk" rows="10" class="w-full p-3 bg-white border border-slate-300 rounded-lg shadow-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" placeholder="Enter notes here...">${notesAsString}</textarea><div class="flex items-center justify-end gap-2 mt-2"><button id="cancel-notes-btn-bulk" class="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Cancel</button><button id="save-notes-btn-bulk" class="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors">Save All Notes</button></div></div>`;document.getElementById('notes-input-bulk')?.focus();}else{const renderNote=(note)=>{if(note.id===editingNoteId){return`<div class="bg-white p-3 rounded-lg border-2 border-sky-500 shadow-md"><textarea id="note-input-${note.id}" class="w-full p-2 text-sm text-slate-800 border border-slate-300 rounded-md focus:ring-1 focus:ring-sky-500" rows="4">${note.text}</textarea><div class="flex items-center justify-end gap-2 mt-2"><button data-cancel-note-id="${note.id}" class="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md">Cancel</button><button data-save-note-id="${note.id}" class="px-3 py-1 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md">Save</button></div></div>`;}else{return`<div data-note-id="${note.id}" class="relative bg-white p-3 rounded-lg border border-slate-200 text-pretty cursor-pointer hover:border-sky-400"><button data-delete-note-id="${note.id}" class="absolute top-1.5 right-1.5 h-5 w-5 text-slate-400 hover:text-red-600 rounded-full flex items-center justify-center transition-colors z-10"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button><p class="text-sm text-slate-800 whitespace-pre-wrap pr-4">${note.text}</p><p class="text-xs text-slate-500 mt-2 text-right">${note.date}</p></div>`;}};wrapper.innerHTML=`<div><h4 id="notes-heading" class="text-md font-medium text-slate-700 mb-2 cursor-pointer hover:text-sky-600">Notes</h4><div id="notes-list" class="space-y-3 mb-4 max-h-96 overflow-y-auto pr-2">${task.notes&&task.notes.length>0?task.notes.map(renderNote).join(''):''}</div>${(!task.notes||!task.notes.length)?'<p class="text-sm text-slate-500 mb-4">No notes yet. Click heading to bulk edit or add one below.</p>':''}<div><textarea id="new-note-input" rows="3" class="w-full p-3 bg-white border border-slate-300 rounded-lg shadow-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition" placeholder="Add a new note..."></textarea><div class="flex justify-end mt-2"><button id="add-note-btn" class="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors">Add Note</button></div></div></div>`;}};


    // --- EVENT LISTENERS (Now with API calls) ---

    taskListEl.addEventListener('click', async (e) => {
        const groupHeader = e.target.closest('[data-group-type]');
        if (groupHeader) {
            const groupType = groupHeader.dataset.groupType;
            expandedGroups.has(groupType) ? expandedGroups.delete(groupType) : expandedGroups.add(groupType);
            renderTaskList();
            return;
        }

        const taskItem = e.target.closest('.task-item');
        if (!taskItem) return;

        const taskId = parseInt(taskItem.dataset.id);

        if (e.target.matches('input[type="checkbox"]')) {
            const isChecked = e.target.checked;
            const updatedTask = await api.updateTask(taskId, {
                completed: isChecked,
                status: isChecked ? 'Done' : 'Open'
            });
            if (updatedTask) {
                updateLocalTask(updatedTask);
                renderTaskList();
                if (selectedTaskId === taskId) renderTaskDetails(taskId);
            }
        } else {
            if (selectedTaskId !== taskId) {
                selectedTaskId = taskId;
                isEditingTags = isEditingNotes = isEditingDueDate = isEditingDueTime = isEditingTitle = isSelectingIcon = isEditingTypes = false;
                editingNoteId = null;
                renderTaskList();
                renderTaskDetails(taskId);
            }
        }
    });

    taskDetailsContainerEl.addEventListener('click', async (e) => {
        if (!selectedTaskId) return;
        const task = tasks.find(t => t.id === selectedTaskId);
        if (!task) return;

        // Type editing
        if (e.target.closest('#type-label')) {
            isEditingTypes = true;
            renderTaskDetails(selectedTaskId);
            return;
        }
        if (e.target.closest('#cancel-types-btn')) {
            isEditingTypes = false;
            renderTaskDetails(selectedTaskId);
            return;
        }
        if (e.target.closest('#save-types-btn')) {
            const input = document.getElementById('types-input');
            const newTypes = input.value.split(',').map(t => t.trim()).filter(t => t);
            const result = await api.updateConfig({ task_types: newTypes });
            if (result) {
                availableTypes = newTypes;
                isEditingTypes = false;
                renderTaskDetails(selectedTaskId);
            }
            return;
        }
        if (e.target.closest('#task-type')) {
            const currentTypeIndex = availableTypes.indexOf(task.type);
            const nextTypeIndex = (currentTypeIndex + 1) % availableTypes.length;
            const newType = availableTypes[nextTypeIndex];
            const updatedTask = await api.updateTask(selectedTaskId, { type: newType });
            if (updatedTask) {
                updateLocalTask(updatedTask);
                renderTaskDetails(selectedTaskId);
                renderTaskList();
            }
            return;
        }

        // Icon selection
        if (e.target.closest('#task-icon')) {
            isSelectingIcon = true;
            renderTaskDetails(selectedTaskId);
            return;
        }
        if (e.target.closest('#cancel-icon-select')) {
            isSelectingIcon = false;
            renderTaskDetails(selectedTaskId);
            return;
        }
        if (e.target.closest('[data-icon-name]')) {
            const iconName = e.target.closest('[data-icon-name]').dataset.iconName;
            const updatedTask = await api.updateTask(selectedTaskId, { icon: iconName });
            if (updatedTask) {
                isSelectingIcon = false;
                updateLocalTask(updatedTask);
                renderTaskDetails(selectedTaskId);
                renderTaskList();
            }
            return;
        }

        // Title editing
        if (e.target.closest('#task-title')) {
            isEditingTitle = true;
            renderTaskDetails(selectedTaskId);
            return;
        }
        if (e.target.closest('#cancel-title-btn')) {
            isEditingTitle = false;
            renderTaskDetails(selectedTaskId);
            return;
        }
        if (e.target.closest('#save-title-btn')) {
            const input = document.getElementById('title-input');
            const newName = input.value.trim();
            if (newName && newName !== task.name) {
                const updatedTask = await api.updateTask(selectedTaskId, { name: newName });
                if(updatedTask) {
                    isEditingTitle = false;
                    updateLocalTask(updatedTask);
                    renderTaskDetails(selectedTaskId);
                    renderTaskList(); // Also update the list on the left
                }
            } else {
                isEditingTitle = false;
                renderTaskDetails(selectedTaskId);
            }
            return;
        }

        const statusBadge = e.target.closest('#status-badge');
        if (statusBadge) {
            const statusOrder = ['Open', 'On Hold', 'Done', 'Canceled'];
            const currentStatusIndex = statusOrder.indexOf(task.status);
            const newStatus = statusOrder[(currentStatusIndex + 1) % statusOrder.length];
            const updatedTask = await api.updateTask(selectedTaskId, {
                status: newStatus,
                completed: newStatus === 'Done'
            });
            if(updatedTask) {
                updateLocalTask(updatedTask);
                renderTaskDetails(selectedTaskId);
                renderTaskList();
            }
            return;
        }

        const priorityBadge = e.target.closest('#priority-badge');
        if (priorityBadge) {
            const priorityOrder = ['Low', 'Medium', 'High'];
            const currentPriorityIndex = priorityOrder.indexOf(task.priority);
            const newPriority = priorityOrder[(currentPriorityIndex + 1) % priorityOrder.length];
            const updatedTask = await api.updateTask(selectedTaskId, { priority: newPriority });
            if (updatedTask) {
                updateLocalTask(updatedTask);
                renderTaskDetails(selectedTaskId);
            }
            return;
        }

        // --- All other event handlers follow a similar pattern:
        // 1. Get user input
        // 2. Call api.updateTask
        // 3. On success, update local cache and re-render

        // Due Date
        if (e.target.closest('#due-date-text')) { isEditingDueDate = true; renderDueDate(task); return; }
        if (e.target.closest('#cancel-due-date-btn')) { isEditingDueDate = false; renderDueDate(task); return; }
        if (e.target.closest('#save-due-date-btn')) {
            const input = document.getElementById('due-date-input');
            const updatedTask = await api.updateTask(selectedTaskId, { dueDate: input.value });
            if(updatedTask) {
                isEditingDueDate = false;
                updateLocalTask(updatedTask);
                renderTaskDetails(selectedTaskId);
                renderTaskList();
            }
            return;
        }

        // Due Time
        if (e.target.closest('#due-time-text')) { isEditingDueTime = true; renderDueTime(task); return; }
        if (e.target.closest('#cancel-due-time-btn')) { isEditingDueTime = false; renderDueTime(task); return; }
        if (e.target.closest('#save-due-time-btn')) {
            const input = document.getElementById('due-time-input');
            const updatedTask = await api.updateTask(selectedTaskId, { dueTime: input.value });
             if(updatedTask) {
                isEditingDueTime = false;
                updateLocalTask(updatedTask);
                renderTaskDetails(selectedTaskId);
            }
            return;
        }

        // Tags
        if (e.target.closest('#tags-heading')) { isEditingTags = true; renderTagsSection(task); return; }
        if (e.target.closest('#cancel-tags-btn')) { isEditingTags = false; renderTagsSection(task); return; }
        if (e.target.closest('#save-tags-btn')) {
            const input = document.getElementById('tags-input');
            const newTags = input.value.split(' ').map(t => t.trim().replace(/^#/, '')).filter(t => t);
            const updatedTask = await api.updateTask(selectedTaskId, { tags: [...new Set(newTags)].sort() });
            if (updatedTask) {
                isEditingTags = false;
                updateLocalTask(updatedTask);
                renderTaskDetails(selectedTaskId);
            }
            return;
        }

        // Notes
        if (e.target.closest('[data-delete-note-id]')) {
            e.stopPropagation();
            const noteIdToDelete = parseInt(e.target.closest('[data-delete-note-id]').dataset.deleteNoteId);
            const newNotes = task.notes.filter(n => n.id !== noteIdToDelete);
            const updatedTask = await api.updateTask(selectedTaskId, { notes: newNotes });
             if (updatedTask) {
                if (editingNoteId === noteIdToDelete) editingNoteId = null;
                updateLocalTask(updatedTask);
                renderNotesSection(updatedTask);
            }
            return;
        }
        if (e.target.closest('#notes-heading')) { isEditingNotes = true; editingNoteId = null; renderNotesSection(task); return; }
        if (e.target.closest('[data-note-id]')) { editingNoteId = parseInt(e.target.closest('[data-note-id]').dataset.noteId); isEditingNotes = false; renderNotesSection(task); return; }
        if (e.target.closest('#add-note-btn')) {
            const input = document.getElementById('new-note-input');
            if (input.value.trim()) {
                const newNote = { id: Date.now(), date: new Date().toISOString().split('T')[0], text: input.value.trim() };
                const updatedTask = await api.updateTask(selectedTaskId, { notes: [...task.notes, newNote] });
                if(updatedTask) {
                    updateLocalTask(updatedTask);
                    renderTaskDetails(selectedTaskId);
                }
            }
            return;
        }
        if (e.target.closest('[data-save-note-id]')) {
            const noteId = parseInt(e.target.closest('[data-save-note-id]').dataset.saveNoteId);
            const input = document.getElementById(`note-input-${noteId}`);
            const newNotes = task.notes.map(n => n.id === noteId ? { ...n, text: input.value.trim() } : n);
            const updatedTask = await api.updateTask(selectedTaskId, { notes: newNotes });
            if (updatedTask) {
                editingNoteId = null;
                updateLocalTask(updatedTask);
                renderNotesSection(updatedTask);
            }
            return;
        }
        if (e.target.closest('[data-cancel-note-id]')) { editingNoteId = null; renderNotesSection(task); return; }
        if (e.target.closest('#save-notes-btn-bulk')) {
            const input = document.getElementById('notes-input-bulk');
            const notesSeparator = '----------------------------------------';
            const newNotes = input.value.split(notesSeparator).map((block, i) => {
                const trimmed = block.trim(); if (!trimmed) return null;
                const lines = trimmed.split('\n');
                const dateLine = lines.find(l => l.toLowerCase().startsWith('date:'));
                const ex = task.notes[i];
                return { id: ex ? ex.id : Date.now() + i, date: dateLine ? dateLine.substring(5).trim() : (ex ? ex.date : new Date().toISOString().split('T')[0]), text: lines.filter(l => !l.toLowerCase().startsWith('date:')).join('\n').trim() };
            }).filter(Boolean);
            const updatedTask = await api.updateTask(selectedTaskId, { notes: newNotes });
            if (updatedTask) {
                isEditingNotes = false;
                updateLocalTask(updatedTask);
                renderNotesSection(updatedTask);
            }
            return;
        }
        if (e.target.closest('#cancel-notes-btn-bulk')) { isEditingNotes = false; renderNotesSection(task); return; }
    });

    // --- INITIALIZATION ---
    const init = async () => {
        availableIcons = await api.getIcons();
        const config = await api.getConfig();
        availableTypes = config.task_types;

        const addTaskBtn = document.getElementById('add-task-btn');
        addTaskBtn.addEventListener('click', async () => {
            const newTaskData = {
                name: "New Task",
                icon: "general.svg",
                type: "General",
                summary: "Add a short summary here.",
                notes: [],
                status: "Open",
                priority: "Medium",
                dueDate: new Date().toISOString().split('T')[0],
                dueTime: "",
                completed: false,
                tags: []
            };
            const createdTask = await api.createTask(newTaskData);
            if (createdTask) {
                tasks.push(createdTask);
                selectedTaskId = createdTask.id;
                renderTaskList();
                renderTaskDetails(createdTask.id);
            }
        });

        tasks = await api.getTasks();
        renderTaskList();
        // Update placeholder to show the "Select a task" message
        placeholderEl.innerHTML = `<div class="text-center"><svg xmlns="http://www.w3.org/2000/svg" class="mx-auto h-12 w-12 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg><h2 class="mt-2 text-lg font-medium text-slate-700">Select a task</h2><p class="mt-1 text-sm text-slate-500">Choose a task from the list to see its details.</p></div>`;
    };

    init();
});
