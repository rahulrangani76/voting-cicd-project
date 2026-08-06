const grid = document.getElementById('candidateGrid');
const totalVotesEl = document.getElementById('totalVotes');
const messageEl = document.getElementById('message');
const refreshButton = document.getElementById('refreshButton');
const TOKEN_KEY = 'cloudvote-voter-token';

function initials(name) {
  return name.split(' ').map(part => part[0]).slice(0, 2).join('');
}

function showMessage(text, type) {
  messageEl.textContent = text;
  messageEl.className = `message show ${type}`;
}

function render(data) {
  totalVotesEl.textContent = data.totalVotes;
  const alreadyVoted = Boolean(localStorage.getItem(TOKEN_KEY));
  grid.innerHTML = data.candidates.map(candidate => {
    const percentage = data.totalVotes ? Math.round((candidate.votes / data.totalVotes) * 100) : 0;
    return `
      <article class="candidate-card">
        <div class="card-top">
          <div class="avatar" style="background:${candidate.color}">${initials(candidate.name)}</div>
          <div><h3>${candidate.name}</h3><p>${candidate.role}</p></div>
        </div>
        <div class="vote-row">
          <div class="progress-track"><div class="progress-bar" style="width:${percentage}%;background:${candidate.color}"></div></div>
          <div class="vote-count">${candidate.votes} votes</div>
        </div>
        <button class="vote-button" data-id="${candidate.id}" ${alreadyVoted ? 'disabled' : ''}>
          ${alreadyVoted ? 'Vote recorded' : 'Vote for candidate'}
        </button>
      </article>`;
  }).join('');

  document.querySelectorAll('.vote-button').forEach(button => {
    button.addEventListener('click', () => submitVote(Number(button.dataset.id)));
  });
}

async function loadCandidates() {
  try {
    const response = await fetch('/api/candidates');
    if (!response.ok) throw new Error('Could not load candidates.');
    render(await response.json());
  } catch (error) {
    showMessage(error.message, 'error');
  }
}

async function submitVote(candidateId) {
  try {
    const voterToken = localStorage.getItem(TOKEN_KEY) || crypto.randomUUID();
    const response = await fetch('/api/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateId, voterToken })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Vote failed.');
    localStorage.setItem(TOKEN_KEY, result.voterToken);
    showMessage('Your vote has been recorded successfully.', 'success');
    await loadCandidates();
  } catch (error) {
    showMessage(error.message, 'error');
  }
}

refreshButton.addEventListener('click', loadCandidates);
loadCandidates();
